// Pure helpers for scripts/stress-hunt.mjs (APP-925). No I/O here, so every function can be tested with fake samples.

/** The only REST tools the stress tool may call. Everything else is refused, so it cannot touch project files. */
export const ALLOWED_TOOLS = Object.freeze([
  'workspace_list',
  'workspace_open',
  'spend_guard_status',
  'export_queue_add',
  'export_queue_render_all',
  'export_queue_list',
]);

export const READ_ONLY_PROBES = Object.freeze(['spend_guard_status', 'workspace_list', 'export_queue_list']);

export const DEFAULTS = Object.freeze({
  cdpPort: 39555,
  minutes: 10,
  gaps: [1000],
  seed: 1,
  sampleMs: 1000,
  memLimitMb: 1400,
  stuckMs: 10000,
  restSlowMs: 10000,
  cdpTimeoutMs: 5000,
  restProbe: 'spend_guard_status',
  exportAfterS: 10,
  out: 'stress-hunt-report.json',
  exeName: 'AI Video Production Editor.exe',
});

const BOOLEAN_FLAGS = new Set(['pages-fast', 'with-resize', 'with-scroll', 'dry-run', 'help']);
const VALUE_FLAGS = new Set([
  'cdp-port', 'minutes', 'gap-ms', 'seed', 'sample-ms', 'mem-limit-mb', 'stuck-ms', 'rest-slow-ms', 'rest-probe',
  'with-export', 'export-after-s', 'out', 'log', 'connect-file', 'only', 'skip', 'exe-name',
]);

const toNumber = (name, value, { min = 0 } = {}) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min) throw new Error(`--${name} needs a number of at least ${min}, got "${value}"`);
  return n;
};
const toList = (value) => String(value).split(',').map((s) => s.trim()).filter(Boolean);

/** Turn argv (without node and script) into options. Throws Error with a plain message on a bad flag. */
export const parseArgs = (argv) => {
  const o = { ...DEFAULTS, gaps: [...DEFAULTS.gaps], pagesFast: false, withResize: false, withScroll: false, withExport: null, dryRun: false, help: false, log: null, connectFile: null, only: [], skip: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) throw new Error(`unexpected argument "${arg}"`);
    const [name, inline] = arg.slice(2).split(/=(.*)/s, 2);
    if (BOOLEAN_FLAGS.has(name)) {
      if (inline !== undefined) throw new Error(`--${name} does not take a value`);
      if (name === 'pages-fast') o.pagesFast = true;
      else if (name === 'with-resize') o.withResize = true;
      else if (name === 'with-scroll') o.withScroll = true;
      else if (name === 'dry-run') o.dryRun = true;
      else o.help = true;
      continue;
    }
    if (!VALUE_FLAGS.has(name)) throw new Error(`unknown flag --${name}`);
    let value = inline;
    if (value === undefined) {
      value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) throw new Error(`--${name} needs a value`);
      i += 1;
    }
    switch (name) {
      case 'cdp-port': o.cdpPort = toNumber(name, value, { min: 1 }); break;
      case 'minutes': o.minutes = toNumber(name, value, { min: 0.01 }); break;
      case 'gap-ms': o.gaps = toList(value).map((g) => toNumber(name, g)); if (!o.gaps.length) throw new Error('--gap-ms needs at least one number'); break;
      case 'seed': o.seed = toNumber(name, value); break;
      case 'sample-ms': o.sampleMs = toNumber(name, value, { min: 100 }); break;
      case 'mem-limit-mb': o.memLimitMb = toNumber(name, value, { min: 1 }); break;
      case 'stuck-ms': o.stuckMs = toNumber(name, value, { min: 1000 }); break;
      case 'rest-slow-ms': o.restSlowMs = toNumber(name, value, { min: 1000 }); break;
      case 'rest-probe': o.restProbe = value; break;
      case 'with-export': o.withExport = value; break;
      case 'export-after-s': o.exportAfterS = toNumber(name, value); break;
      case 'out': o.out = value; break;
      case 'log': o.log = value; break;
      case 'connect-file': o.connectFile = value; break;
      case 'only': o.only = toList(value).map((s) => s.toUpperCase()); break;
      case 'skip': o.skip = toList(value).map((s) => s.toUpperCase()); break;
      case 'exe-name': o.exeName = value; break;
      default: break;
    }
  }
  if (!READ_ONLY_PROBES.includes(o.restProbe)) {
    throw new Error('--rest-probe must be a read-only tool: ' + READ_ONLY_PROBES.join(', '));
  }
  return o;
};

export const scenarioNames = (o) => [o.pagesFast && 'pages-fast', o.withExport && 'with-export', o.withResize && 'with-resize', o.withScroll && 'with-scroll'].filter(Boolean);

/** Workspace ids from the text of src/types.ts (the string literals of the `Workspace` union). Studio tool ids come at run time from workspace_list. */
export const parseWorkspaceIdsFromTypes = (source) => {
  const start = source.indexOf('export type Workspace =');
  if (start < 0) return [];
  const rest = source.slice(start);
  const end = rest.indexOf(';');
  const block = end < 0 ? rest : rest.slice(0, end);
  return [...block.matchAll(/'([A-Z0-9_]+)'/g)].map((m) => m[1]);
};

/** Page ids that workspace_list says can be opened. */
export const pagesFromWorkspaceList = (result) =>
  (result?.groups ?? []).flatMap((g) => g.pages ?? []).filter((p) => p && p.available !== false).map((p) => p.id);

export const filterPages = (pages, { only = [], skip = [] } = {}) => {
  const uniq = [...new Set(pages)];
  const kept = only.length ? uniq.filter((p) => only.includes(p)) : uniq;
  return kept.filter((p) => !skip.includes(p));
};

/** Small seeded generator (mulberry32) so a run can be repeated exactly. */
export const makeRng = (seed) => {
  let a = (Number(seed) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** A new shuffled copy; same seed gives the same order. */
export const shuffledOrder = (items, seed) => {
  const rng = makeRng(seed);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** Round `round` of the tour: its own shuffle and the gap from the list (cycled). Different rounds give different orders. */
export const tourRound = (pages, round, { seed = 1, gaps = [1000] } = {}) => ({
  round,
  gapMs: gaps[round % gaps.length],
  order: shuffledOrder(pages, Number(seed) * 1000 + round + 1),
});

/** The CDP target of the editor: type "page" whose url contains studio.html. Other pages (Midjourney window, iframes, workers) are ignored. */
export const pickPageTarget = (targets) =>
  (targets ?? []).find((t) => t && t.type === 'page' && String(t.url || '').includes('studio.html') && t.webSocketDebuggerUrl) ?? null;

/** Pick the renderer process that belongs to the editor page.
 * `before` and `after` are SystemInfo.getProcessInfo lists ({type, id, cpuTime}) taken around a short busy loop run in the page.
 * The renderer whose CPU time grew most is the page's own. If nothing grew, fall back to the largest working set. */
export const pickRendererPid = (before, after, workingSetMbByPid = {}) => {
  const prior = new Map((before ?? []).filter((p) => p.type === 'renderer').map((p) => [p.id, p.cpuTime ?? 0]));
  let best = null;
  for (const p of after ?? []) {
    if (p.type !== 'renderer' || !prior.has(p.id)) continue;
    const delta = (p.cpuTime ?? 0) - prior.get(p.id);
    if (!best || delta > best.delta) best = { pid: p.id, delta };
  }
  if (best && best.delta > 0) return { pid: best.pid, how: 'cpu-delta', delta: best.delta };
  const fallback = Object.entries(workingSetMbByPid).sort((a, b) => b[1] - a[1])[0];
  return fallback ? { pid: Number(fallback[0]), how: 'largest-working-set', delta: 0 } : null;
};

const ms = (s) => Number(s);

/** Classify one diagnostics log line. Returns null for lines that do not matter. */
export const classifyLogLine = (line) => {
  const text = String(line);
  let m = /\[health\]\s+the page was busy for (\d+)\s*ms on (\S+)/i.exec(text);
  if (m) return { kind: 'health-busy', ms: ms(m[1]), page: m[2] };
  m = /\[health\]\s+page memory (\d+)\s*MB(?:\s*\(was (\d+)\s*MB\))?(?:\s+on (\S+))?/i.exec(text);
  if (m) return { kind: 'health-memory', mb: ms(m[1]), wasMb: m[2] ? ms(m[2]) : null, page: m[3] ?? null };
  if (/window unresponsive/i.test(text)) return { kind: 'unresponsive' };
  if (/hang stack/i.test(text)) return { kind: 'hang-stack' };
  if (/render-process-gone|renderer gone/i.test(text)) return { kind: 'renderer-gone' };
  if (/\bcrash/i.test(text)) return { kind: 'crash' };
  if (/\[health\]/i.test(text)) return { kind: 'health-other' };
  return null;
};

/** Split a new chunk of the log into whole lines. `carry` is the unfinished last line from the previous chunk. */
export const splitLogChunk = (carry, chunk) => {
  const parts = (carry + chunk).split(/\r?\n/);
  const rest = parts.pop();
  return { lines: parts, carry: rest };
};

/** Pick the lines worth keeping. The frames under a "hang stack:" line (indented lines) stay attached to it. */
export const relevantLogEntries = (lines) => {
  const out = [];
  let inStack = false;
  for (const line of lines) {
    const c = classifyLogLine(line);
    if (c) {
      out.push({ line, ...c });
      inStack = c.kind === 'hang-stack';
    } else if (inStack && /^\s{2,}\S/.test(line)) {
      out.push({ line, kind: 'hang-frame' });
    } else {
      inStack = false;
    }
  }
  return out;
};

/** Which of the verdict reasons apply right now?
 * state: { cdpSilentMs, restPendingMs, restLatencyMs, rendererMb, newLogEntries }
 * cdpSilentMs: time since the page last answered the `1` probe. restPendingMs: age of an unanswered REST probe (0 if none). */
export const evaluateVerdict = (state, opts = {}) => {
  const o = { ...DEFAULTS, ...opts };
  const reasons = [];
  if ((state.cdpSilentMs ?? 0) >= o.stuckMs) reasons.push({ kind: 'page-stuck', detail: `no answer from the page for ${Math.round(state.cdpSilentMs)} ms` });
  const restMs = Math.max(state.restPendingMs ?? 0, state.restLatencyMs ?? 0);
  if (restMs > o.restSlowMs) reasons.push({ kind: 'rest-slow', detail: `REST reply took ${Math.round(restMs)} ms` });
  if ((state.rendererMb ?? 0) > o.memLimitMb) reasons.push({ kind: 'memory', detail: `renderer working set ${Math.round(state.rendererMb)} MB is above ${o.memLimitMb} MB` });
  for (const e of state.newLogEntries ?? []) {
    if (e.kind === 'unresponsive') reasons.push({ kind: 'unresponsive-line', detail: e.line });
    else if (e.kind === 'renderer-gone') reasons.push({ kind: 'renderer-gone', detail: e.line });
  }
  return { hang: reasons.length > 0, reasons };
};

/** Statistics over all samples and health lines. */
export const summarize = (samples, logEntries = []) => {
  const peakByPage = {};
  let slowestRestMs = 0;
  let slowestCdpMs = 0;
  let peakRendererMb = 0;
  let peakGpuMb = 0;
  let maxGrowth30sMb = 0;
  samples.forEach((s, i) => {
    const key = s.page ?? 'unknown';
    if (typeof s.rendererMb === 'number') {
      peakByPage[key] = Math.max(peakByPage[key] ?? 0, s.rendererMb);
      peakRendererMb = Math.max(peakRendererMb, s.rendererMb);
      for (let j = i - 1; j >= 0 && s.t - samples[j].t <= 30000; j -= 1) {
        if (typeof samples[j].rendererMb === 'number') maxGrowth30sMb = Math.max(maxGrowth30sMb, s.rendererMb - samples[j].rendererMb);
      }
    }
    if (typeof s.gpuMb === 'number') peakGpuMb = Math.max(peakGpuMb, s.gpuMb);
    if (typeof s.restMs === 'number') slowestRestMs = Math.max(slowestRestMs, s.restMs);
    if (typeof s.cdpMs === 'number') slowestCdpMs = Math.max(slowestCdpMs, s.cdpMs);
  });
  const busy = logEntries.filter((e) => e.kind === 'health-busy');
  return {
    sampleCount: samples.length,
    peakRendererMb,
    peakGpuMb,
    peakRendererMbByPage: peakByPage,
    maxRendererGrowthIn30sMb: maxGrowth30sMb,
    slowestRestMs,
    slowestCdpMs,
    healthBusyOver2s: busy.filter((e) => e.ms > 2000).length,
    healthBusyLongestMs: busy.reduce((m, e) => Math.max(m, e.ms), 0),
    unresponsiveLines: logEntries.filter((e) => e.kind === 'unresponsive').length,
  };
};

const redactOptions = (o) => ({ ...o });

/** The JSON report. On a hang it carries the last 60 samples, the evidence and the stack; otherwise the statistics only (plus the last 60 samples for context). */
export const buildReport = ({ verdict, reasons = [], options, startedAt, endedAt, samples, logEntries = [], hangStack = null, pageId = null, pageUrl = null, currentPage = null, rendererPid = null, rendererHow = null, gpuPid = null, actions = { count: 0, last: [] }, errors = [] }) => ({
  verdict,
  reasons,
  startedAt,
  endedAt,
  durationS: Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 1000),
  options: redactOptions(options),
  page: { targetId: pageId, url: pageUrl, currentWorkspace: currentPage },
  processes: { rendererPid, rendererFoundBy: rendererHow, gpuPid },
  summary: summarize(samples, logEntries),
  lastSamples: samples.slice(-60),
  logLines: logEntries.map((e) => e.line),
  hangStack,
  actions,
  errors: errors.slice(-50),
});

/** Plain-text plan for --dry-run: what would run and which tools would be called. */
export const planLines = (o, { pages, source }) => {
  const lines = [];
  lines.push(`scenarios: ${scenarioNames(o).join(', ') || '(none: sampling only)'}`);
  lines.push(`duration: ${o.minutes} min, sample every ${o.sampleMs} ms, seed ${o.seed}`);
  lines.push(`verdict limits: page silent >= ${o.stuckMs} ms, REST > ${o.restSlowMs} ms, renderer > ${o.memLimitMb} MB, or an "unresponsive" log line`);
  lines.push(`report: ${o.out}`);
  lines.push(`REST tools that would be called: ${[
    o.restProbe + ' (every sample)',
    o.pagesFast && 'workspace_list (once) and workspace_open (one per page visit)',
    o.withExport && (o.withExport === 'add' ? 'export_queue_add then export_queue_render_all, export_queue_list (every 15 s)' : `export_queue_render_all {jobId: ${o.withExport}}, export_queue_list (every 15 s)`),
  ].filter(Boolean).join('; ')}`);
  lines.push(`CDP: Runtime.evaluate "1" every sample${o.withScroll ? ', tiny scroll script' : ''}${o.withResize ? ', Browser.setWindowBounds (falls back to Emulation.setDeviceMetricsOverride)' : ''}; on a verdict Debugger.pause for 3 s, then resume`);
  if (o.pagesFast) {
    lines.push(`pages (${pages.length}, from ${source}): ${pages.join(' ')}`);
    for (let r = 0; r < Math.min(3, Math.ceil(o.gaps.length * 1.5)); r += 1) {
      const t = tourRound(pages, r, o);
      lines.push(`  round ${r}: gap ${t.gapMs} ms, order ${t.order.join(' ')}`);
    }
  }
  return lines;
};
