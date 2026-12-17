// Stress hunt for the "not responding" hang of APP-925: drive a RUNNING (packaged) editor hard and watch it.
//
// Plain Node 24, no dependencies. The editor must have been started with --remote-debugging-port=39555 (or pass --cdp-port).
// It never deletes or changes project files. It only (a) opens pages, (b) starts an export when you pass --with-export,
// (c) changes the window size and scroll position. Only the REST tools listed in ALLOWED_TOOLS (stress-hunt-lib.mjs) can be called.
//
// Usage (run from the repo folder):
//   10-minute fast page tour, gaps of 1000, 250 and 0 ms in turn:
//     node scripts/stress-hunt.mjs --pages-fast --gap-ms 1000,250,0 --minutes 10 --out stress-tour.json
//   tour plus an export (render the jobs in the export queue; "add" first adds jobs for the enabled destinations,
//   or pass the id of a job already in the queue):
//     node scripts/stress-hunt.mjs --pages-fast --with-export add --with-resize --with-scroll --minutes 10 --out stress-export.json
//   30-minute soak (1 s gap, resize and scroll too, stop at 1400 MB):
//     node scripts/stress-hunt.mjs --pages-fast --with-resize --with-scroll --minutes 30 --mem-limit-mb 1400 --out stress-soak.json
//   Show the plan and the tools it would call, without calling anything:
//     node scripts/stress-hunt.mjs --pages-fast --with-export add --dry-run
// More: --seed N  --only A,B  --skip A,B  --sample-ms 1000  --stuck-ms 10000  --rest-slow-ms 10000  --export-after-s 10
//       --cdp-port 39555  --log <diagnostics.log>  --connect-file <studio-connect.json>  --rest-probe spend_guard_status
// Exit codes: 0 no hang, 2 hang/stall verdict (report written), 1 could not run.
//
// How it finds the editor:
//  - REST: apiUrl and token from %USERPROFILE%\.ai-video-production-editor\studio-connect.json (also holds the editor's main pid).
//  - Page: http://127.0.0.1:<port>/json/list, the target with type "page" whose url contains studio.html (never the Midjourney window, iframes, workers).
//  - Renderer: the editor's child processes (parent pid = main pid from studio-connect.json) with --type=renderer are listed with
//    Get-CimInstance. To tell which one is the page's own, we ask CDP SystemInfo.getProcessInfo (browser target) for each
//    process's cpuTime, run a 300 ms busy loop in the page, ask again; the renderer whose cpuTime grew most is the page's.
//    If that is unclear, the renderer with the largest working set is used (and the report says so).
//  - GPU: the child with --type=gpu-process.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  ALLOWED_TOOLS, parseArgs, scenarioNames, parseWorkspaceIdsFromTypes, pagesFromWorkspaceList, filterPages, tourRound,
  pickPageTarget, pickRendererPid, splitLogChunk, relevantLogEntries, evaluateVerdict, buildReport, planLines,
} from './stress-hunt-lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const t0 = Date.now();
const stamp = () => new Date().toISOString();
const say = (msg) => console.log(`[${stamp()}] ${msg}`);
const sleep = (n) => new Promise((r) => setTimeout(r, n));
const withTimeout = (p, n, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what} timed out after ${n} ms`)), n))]);

let opts;
try {
  opts = parseArgs(process.argv.slice(2));
} catch (e) {
  console.error(`stress-hunt: ${e.message} (try --help)`);
  process.exit(1);
}
if (opts.help) {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'));
  process.exit(0);
}

const home = os.homedir();
const connectFile = opts.connectFile || process.env.STUDIO_CONNECT_FILE || path.join(home, '.ai-video-production-editor', 'studio-connect.json');
const userData = process.env.STUDIO_USER_DATA_DIR || path.join(process.env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'ai-video-production-editor');
const logPath = opts.log || path.join(userData, 'diagnostics.log');

// ---- dry run ---------------------------------------------------------------------------------------------------------
if (opts.dryRun) {
  const typesSrc = fs.readFileSync(path.join(here, '..', 'src', 'types.ts'), 'utf8');
  const pages = filterPages(parseWorkspaceIdsFromTypes(typesSrc), opts);
  say('DRY RUN: nothing is called.');
  say(`connect file: ${connectFile}`);
  say(`CDP: http://127.0.0.1:${opts.cdpPort}/json/list (target type "page", url contains studio.html)`);
  say(`diagnostics log: ${logPath}`);
  say(`allowed REST tools: ${ALLOWED_TOOLS.join(', ')}`);
  for (const l of planLines(opts, { pages, source: 'src/types.ts (at run time workspace_list is used, which also lists studio tool pages)' })) say(l);
  process.exit(0);
}

// ---- REST ------------------------------------------------------------------------------------------------------------
const connect = JSON.parse(fs.readFileSync(connectFile, 'utf8'));
if (!connect.apiUrl || !connect.token) throw new Error(`no apiUrl/token in ${connectFile}`);
const callTool = async (name, body = {}, timeoutMs = 30000) => {
  if (!ALLOWED_TOOLS.includes(name)) throw new Error(`tool ${name} is not allowed in the stress tool`);
  const started = performance.now();
  const res = await fetch(`${connect.apiUrl}/tools/${name}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${connect.token}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* keep text */ }
  return { ok: res.ok, status: res.status, json, text, ms: performance.now() - started };
};
// The REST envelope differs between versions; look for the payload with groups in it.
const unwrap = (r) => r?.json?.result ?? r?.json?.data ?? r?.json;

// ---- processes (Windows) ---------------------------------------------------------------------------------------------
const ps = (script, timeoutMs = 15000) => new Promise((resolve, reject) => {
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { timeout: timeoutMs, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (err, stdout) => (err ? reject(err) : resolve(stdout)));
});
const listEditorProcesses = async () => {
  const mainPid = Number(connect.pid) || 0;
  const out = await ps(`Get-CimInstance Win32_Process -Filter "Name='${opts.exeName}'" | Select-Object ProcessId,ParentProcessId,CommandLine | ConvertTo-Json -Compress`);
  const rows = [].concat(out.trim() ? JSON.parse(out) : []);
  const kids = rows.filter((r) => !mainPid || r.ParentProcessId === mainPid);
  const typeOf = (r) => /--type=([\w-]+)/.exec(r.CommandLine || '')?.[1] ?? 'browser';
  return { mainPid, renderers: kids.filter((r) => typeOf(r) === 'renderer').map((r) => r.ProcessId), gpu: kids.filter((r) => typeOf(r) === 'gpu-process').map((r) => r.ProcessId) };
};
const workingSetsMb = async (pids) => {
  if (!pids.length) return {};
  const out = await ps(`Get-Process -Id ${pids.join(',')} -ErrorAction SilentlyContinue | Select-Object Id,WorkingSet64 | ConvertTo-Json -Compress`, 8000);
  const map = {};
  for (const r of [].concat(out.trim() ? JSON.parse(out) : [])) map[r.Id] = Math.round(r.WorkingSet64 / 1048576);
  return map;
};

// ---- CDP -------------------------------------------------------------------------------------------------------------
const openCdp = (wsUrl) => new Promise((resolve, reject) => {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const waiting = new Map();
  const listeners = new Set();
  const api = {
    open: true,
    send: (method, params = {}, timeoutMs = 5000) => new Promise((res, rej) => {
      if (!api.open) return rej(new Error('cdp closed'));
      id += 1;
      const mine = id;
      const timer = setTimeout(() => { waiting.delete(mine); rej(new Error(`${method} timed out after ${timeoutMs} ms`)); }, timeoutMs);
      waiting.set(mine, { res: (v) => { clearTimeout(timer); res(v); }, rej: (e) => { clearTimeout(timer); rej(e); } });
      ws.send(JSON.stringify({ id: mine, method, params }));
    }),
    on: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    close: () => { try { ws.close(); } catch { /* already closed */ } },
  };
  ws.onopen = () => resolve(api);
  ws.onerror = () => reject(new Error('cdp connect failed'));
  ws.onclose = () => { api.open = false; for (const w of waiting.values()) w.rej(new Error('cdp closed')); waiting.clear(); };
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && waiting.has(msg.id)) {
      const w = waiting.get(msg.id);
      waiting.delete(msg.id);
      if (msg.error) w.rej(new Error(`${msg.error.message || JSON.stringify(msg.error)}`)); else w.res(msg.result);
    } else if (msg.method) for (const fn of listeners) fn(msg);
  };
});
const cdpBase = `http://127.0.0.1:${opts.cdpPort}`;
const findTarget = async () => pickPageTarget(await (await fetch(`${cdpBase}/json/list`, { signal: AbortSignal.timeout(4000) })).json());

// ---- state -----------------------------------------------------------------------------------------------------------
const samples = [];
const logEntries = [];
const errors = [];
const actions = { count: 0, last: [] };
const noteError = (msg) => { errors.push(`${stamp()} ${msg}`); say(`ERROR ${msg}`); };
const act = (msg) => { actions.count += 1; actions.last.push(`${stamp()} ${msg}`); if (actions.last.length > 30) actions.last.shift(); say(msg); };
let currentPage = null;
let stopping = false;
let target = null;
let page = null; // page CDP connection
let rendererPid = null;
let rendererHow = null;
let gpuPid = null;
const probe = { cdpLastOkAt: Date.now(), cdpMs: null, cdpInflightSince: 0, restInflightSince: 0, restMs: null };
let logOffset = 0;
let logCarry = '';
const originalBounds = { windowId: null, bounds: null, usedEmulation: false };

const readLogTail = () => {
  try {
    const size = fs.statSync(logPath).size;
    if (size < logOffset) logOffset = 0; // rotated
    if (size === logOffset) return [];
    const fd = fs.openSync(logPath, 'r');
    const buf = Buffer.alloc(size - logOffset);
    fs.readSync(fd, buf, 0, buf.length, logOffset);
    fs.closeSync(fd);
    logOffset = size;
    const { lines, carry } = splitLogChunk(logCarry, buf.toString('utf8'));
    logCarry = carry;
    const fresh = relevantLogEntries(lines);
    for (const e of fresh) { logEntries.push(e); if (e.kind !== 'health-memory' && e.kind !== 'health-other') say(`log: ${e.line.trim()}`); }
    return fresh;
  } catch (e) {
    if (e.code !== 'ENOENT') noteError(`log read: ${e.message}`);
    return [];
  }
};

// ---- scenarios -------------------------------------------------------------------------------------------------------
const runTour = async (pages, deadline) => {
  const dead = new Set();
  for (let round = 0; !stopping && Date.now() < deadline; round += 1) {
    const t = tourRound(pages.filter((p) => !dead.has(p)), round, opts);
    act(`tour round ${round}: gap ${t.gapMs} ms, ${t.order.length} pages`);
    for (const id of t.order) {
      if (stopping || Date.now() >= deadline) return;
      act(`workspace_open ${id}`);
      try {
        const r = await callTool('workspace_open', { workspace: id });
        if (!r.ok) { dead.add(id); noteError(`workspace_open ${id}: HTTP ${r.status} ${r.text.slice(0, 160)} (dropped from the tour)`); } else currentPage = id;
      } catch (e) { noteError(`workspace_open ${id}: ${e.message}`); }
      if (t.gapMs > 0) await sleep(t.gapMs); else await sleep(0);
    }
  }
};
const runExport = async (deadline) => {
  await sleep(opts.exportAfterS * 1000);
  if (stopping) return;
  try {
    if (opts.withExport === 'add') {
      act('export_queue_add (all enabled destinations)');
      const a = await callTool('export_queue_add', {});
      if (!a.ok) return noteError(`export_queue_add: HTTP ${a.status} ${a.text.slice(0, 200)}`);
    }
    act(`export_queue_render_all${opts.withExport === 'add' ? '' : ` jobId=${opts.withExport}`}`);
    const r = await callTool('export_queue_render_all', opts.withExport === 'add' ? {} : { jobId: opts.withExport }, 60000);
    if (!r.ok) noteError(`export_queue_render_all: HTTP ${r.status} ${r.text.slice(0, 200)}`);
  } catch (e) { return noteError(`export start: ${e.message}`); }
  while (!stopping && Date.now() < deadline) {
    await sleep(15000);
    try { const l = await callTool('export_queue_list', {}); const j = unwrap(l); say(`export queue: ${JSON.stringify(j?.summary ?? j?.running ?? '?')}`); } catch (e) { noteError(`export_queue_list: ${e.message}`); }
  }
};
const runResize = async (deadline) => {
  const sizes = [[1600, 900], [1024, 768], [1280, 720], [900, 700], [1920, 1080]];
  for (let i = 0; !stopping && Date.now() < deadline; i += 1) {
    const [w, h] = sizes[i % sizes.length];
    try {
      if (!originalBounds.usedEmulation) {
        if (originalBounds.windowId === null) {
          const win = await page.send('Browser.getWindowForTarget', { targetId: target.id });
          originalBounds.windowId = win.windowId;
          originalBounds.bounds = win.bounds;
        }
        act(`resize window to ${w}x${h} (Browser.setWindowBounds)`);
        await page.send('Browser.setWindowBounds', { windowId: originalBounds.windowId, bounds: { windowState: 'normal', width: w, height: h } });
      } else {
        act(`resize page to ${w}x${h} (Emulation.setDeviceMetricsOverride)`);
        await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 0, mobile: false });
      }
    } catch (e) {
      if (!originalBounds.usedEmulation) { originalBounds.usedEmulation = true; say(`Browser.setWindowBounds not available (${e.message}); using Emulation.setDeviceMetricsOverride instead`); } else noteError(`resize: ${e.message}`);
    }
    await sleep(2500);
  }
};
const SCROLL_JS = '(()=>{const l=[document.scrollingElement,...document.querySelectorAll(".app-page-scroll,[class*=overflow-y-auto],[class*=overflow-auto]")];let b=null,m=0;for(const e of l){if(!e)continue;const h=e.scrollHeight-e.clientHeight;if(h>m){m=h;b=e}}if(b)b.scrollTop=b.scrollTop>m/2?0:m;return Math.round(m)})()';
const runScroll = async (deadline) => {
  while (!stopping && Date.now() < deadline) {
    try { const r = await page.send('Runtime.evaluate', { expression: SCROLL_JS, returnByValue: true }, 5000); say(`scroll toggle (scrollable height ${r.result?.value ?? '?'})`); } catch (e) { say(`scroll: ${e.message}`); }
    await sleep(1500);
  }
};
const restoreWindow = async () => {
  try {
    if (originalBounds.usedEmulation) await page?.send('Emulation.clearDeviceMetricsOverride', {}, 3000);
    else if (originalBounds.windowId !== null) await page?.send('Browser.setWindowBounds', { windowId: originalBounds.windowId, bounds: originalBounds.bounds }, 3000);
  } catch { /* best effort */ }
};

// ---- sampling --------------------------------------------------------------------------------------------------------
let procBusy = false;
let lastMem = { renderer: null, gpu: null };
const refreshMemory = async () => {
  if (procBusy) return;
  procBusy = true;
  try {
    const m = await workingSetsMb([rendererPid, gpuPid].filter(Boolean));
    lastMem = { renderer: m[rendererPid] ?? null, gpu: gpuPid ? (m[gpuPid] ?? null) : null };
  } catch (e) { noteError(`memory: ${e.message}`); } finally { procBusy = false; }
};
const startProbes = () => {
  if (!probe.cdpInflightSince) {
    probe.cdpInflightSince = Date.now();
    const started = performance.now();
    (page && page.open ? page.send('Runtime.evaluate', { expression: '1', returnByValue: true }, 5000) : Promise.reject(new Error('no page connection')))
      .then(() => { probe.cdpLastOkAt = Date.now(); probe.cdpMs = Math.round(performance.now() - started); })
      .catch(() => { probe.cdpMs = null; })
      .finally(() => { probe.cdpInflightSince = 0; });
  }
  if (!probe.restInflightSince) {
    probe.restInflightSince = Date.now();
    callTool(opts.restProbe, {}, opts.restSlowMs * 2)
      .then((r) => { probe.restMs = r.ok ? Math.round(r.ms) : null; if (!r.ok) noteError(`${opts.restProbe}: HTTP ${r.status}`); })
      .catch(() => { probe.restMs = null; })
      .finally(() => { probe.restInflightSince = 0; });
  }
  refreshMemory();
};

// ---- hang capture ----------------------------------------------------------------------------------------------------
const capturePauseStack = async () => {
  if (!page || !page.open) return 'no CDP connection to the page at the time of the verdict';
  let off = () => {};
  try {
    const paused = new Promise((resolve) => { off = page.on((m) => { if (m.method === 'Debugger.paused') resolve(m.params); }); });
    await page.send('Debugger.enable', {}, 3000);
    await page.send('Debugger.pause', {}, 3000);
    const params = await Promise.race([paused, sleep(3000).then(() => null)]);
    page.send('Debugger.resume', {}, 3000).catch(() => {});
    if (!params) return 'Debugger.pause: the page did not stop within 3 s, so it is not running script (waiting on the system, memory or the GPU process)';
    return (params.callFrames || []).slice(0, 12).map((f) => `at ${f.functionName || '(anonymous)'} ${String(f.url || '').split('/').slice(-2).join('/')}:${(f.location?.lineNumber ?? 0) + 1}`);
  } catch (e) {
    return `Debugger.pause failed: ${e.message}`;
  } finally {
    off();
    page.send('Debugger.resume', {}, 2000).catch(() => {});
    page.send('Debugger.disable', {}, 2000).catch(() => {});
  }
};
const finish = async (verdict, reasons) => {
  stopping = true;
  let hangStack = null;
  if (verdict !== 'no hang') {
    say(`VERDICT ${verdict}: ${reasons.map((r) => `${r.kind} (${r.detail})`).join('; ')}`);
    hangStack = { pause: await capturePauseStack(), fromLog: [] };
    if (reasons.some((r) => r.kind === 'unresponsive-line')) { await sleep(4800); readLogTail(); }
    hangStack.fromLog = logEntries.filter((e) => e.kind === 'hang-stack' || e.kind === 'hang-frame').map((e) => e.line);
  }
  await restoreWindow();
  const endedAt = stamp();
  const report = buildReport({
    verdict, reasons, options: opts, startedAt: new Date(t0).toISOString(), endedAt, samples,
    logEntries,
    hangStack, pageId: target?.id ?? null, pageUrl: target?.url ?? null, currentPage, rendererPid, rendererHow, gpuPid, actions, errors,
  });
  fs.writeFileSync(opts.out, JSON.stringify(report, null, 2));
  say(`report written to ${path.resolve(opts.out)}`);
  say(`summary: ${JSON.stringify(report.summary)}`);
  page?.close();
  process.exit(verdict === 'no hang' ? 0 : 2);
};

// ---- main ------------------------------------------------------------------------------------------------------------
const main = async () => {
  say(`stress-hunt starting. scenarios: ${scenarioNames(opts).join(', ') || '(sampling only)'}; ${opts.minutes} min; report ${opts.out}`);
  target = await findTarget();
  if (!target) throw new Error(`no CDP page with studio.html on port ${opts.cdpPort}; start the editor with --remote-debugging-port=${opts.cdpPort}`);
  say(`page target ${target.id} ${target.url}`);
  page = await openCdp(target.webSocketDebuggerUrl);
  page.send('Runtime.evaluate', { expression: '1' }).catch(() => {});

  // processes and renderer identification
  const procs = await listEditorProcesses();
  gpuPid = procs.gpu[0] ?? null;
  const ws = await workingSetsMb(procs.renderers);
  try {
    const browserWs = (await (await fetch(`${cdpBase}/json/version`)).json()).webSocketDebuggerUrl;
    const browser = await openCdp(browserWs);
    const before = (await browser.send('SystemInfo.getProcessInfo')).processInfo;
    await page.send('Runtime.evaluate', { expression: '(()=>{const e=Date.now()+300;while(Date.now()<e){}return 1})()', returnByValue: true }, 5000);
    const after = (await browser.send('SystemInfo.getProcessInfo')).processInfo;
    browser.close();
    const mine = new Set(procs.renderers);
    const pick = pickRendererPid(before, after, ws);
    if (pick && (mine.has(pick.pid) || !mine.size)) { rendererPid = pick.pid; rendererHow = pick.how; }
  } catch (e) { say(`SystemInfo.getProcessInfo not usable (${e.message}); falling back to the largest renderer`); }
  if (!rendererPid) {
    const pick = pickRendererPid([], [], ws);
    if (!pick) throw new Error('could not find the editor renderer process');
    rendererPid = pick.pid; rendererHow = pick.how;
  }
  say(`renderer pid ${rendererPid} (found by ${rendererHow}); gpu pid ${gpuPid ?? 'none'}; renderers of the editor: ${procs.renderers.join(',') || '?'}`);

  try { logOffset = fs.statSync(logPath).size; } catch { logOffset = 0; }
  say(`tailing ${logPath} from byte ${logOffset}`);

  const deadline = Date.now() + opts.minutes * 60000;
  const jobs = [];
  if (opts.pagesFast) {
    let pages = [];
    let source = 'workspace_list';
    try { pages = pagesFromWorkspaceList(unwrap(await callTool('workspace_list'))); } catch (e) { noteError(`workspace_list: ${e.message}`); }
    if (!pages.length) { source = 'src/types.ts'; pages = parseWorkspaceIdsFromTypes(fs.readFileSync(path.join(here, '..', 'src', 'types.ts'), 'utf8')); }
    pages = filterPages(pages, opts);
    say(`tour pages from ${source}: ${pages.length}`);
    jobs.push(runTour(pages, deadline));
  }
  if (opts.withExport) jobs.push(runExport(deadline));
  if (opts.withResize) jobs.push(runResize(deadline));
  if (opts.withScroll) jobs.push(runScroll(deadline));
  Promise.allSettled(jobs).then((r) => r.forEach((x) => x.status === 'rejected' && noteError(`scenario failed: ${x.reason?.message}`)));

  process.on('SIGINT', () => { say('interrupted'); finish('no hang', []); });

  // sampling loop
  let lastReconnectTry = 0;
  while (Date.now() < deadline) {
    const tickStart = Date.now();
    startProbes();
    if ((!page || !page.open) && Date.now() - lastReconnectTry > 3000) {
      lastReconnectTry = Date.now();
      try { const nt = await findTarget(); if (nt) { target = nt; page = await openCdp(nt.webSocketDebuggerUrl); say('reconnected to the page'); } } catch { /* page not reachable */ }
    }
    await sleep(Math.min(opts.sampleMs, 1000));
    const fresh = readLogTail();
    const now = Date.now();
    const sample = {
      t: now - t0, iso: new Date(now).toISOString(), page: currentPage,
      rendererMb: lastMem.renderer, gpuMb: lastMem.gpu,
      restMs: probe.restMs, cdpMs: probe.cdpMs,
      cdpSilentMs: now - probe.cdpLastOkAt, restPendingMs: probe.restInflightSince ? now - probe.restInflightSince : 0,
    };
    samples.push(sample);
    if (samples.length % 10 === 0) say(`sample page=${sample.page} renderer=${sample.rendererMb}MB gpu=${sample.gpuMb}MB rest=${sample.restMs}ms cdp=${sample.cdpMs}ms silent=${sample.cdpSilentMs}ms`);
    const v = evaluateVerdict({ cdpSilentMs: sample.cdpSilentMs, restPendingMs: sample.restPendingMs, restLatencyMs: sample.restMs ?? 0, rendererMb: sample.rendererMb, newLogEntries: fresh }, opts);
    if (v.hang) return finish('hang', v.reasons);
    const spent = Date.now() - tickStart;
    if (spent < opts.sampleMs) await sleep(opts.sampleMs - spent);
  }
  readLogTail();
  return finish('no hang', []);
};

main().catch((e) => { console.error(`stress-hunt failed: ${e.message}`); process.exit(1); });
