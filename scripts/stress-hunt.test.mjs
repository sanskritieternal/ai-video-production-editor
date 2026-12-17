// Tests for the pure parts of scripts/stress-hunt.mjs (APP-925), with fake samples. A tiny fake HTTP server exercises the REST call shape.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  ALLOWED_TOOLS, DEFAULTS, parseArgs, scenarioNames, parseWorkspaceIdsFromTypes, pagesFromWorkspaceList, filterPages,
  makeRng, shuffledOrder, tourRound, pickPageTarget, pickRendererPid, classifyLogLine, splitLogChunk, relevantLogEntries,
  evaluateVerdict, summarize, buildReport, planLines,
} from './stress-hunt-lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

test('parseArgs: defaults and combined scenarios', () => {
  const d = parseArgs([]);
  assert.equal(d.cdpPort, 39555);
  assert.equal(d.memLimitMb, 1400);
  assert.deepEqual(d.gaps, [1000]);
  assert.deepEqual(scenarioNames(d), []);
  const o = parseArgs(['--pages-fast', '--with-resize', '--with-scroll', '--with-export', 'add', '--gap-ms', '1000,250,0', '--minutes=2.5', '--seed', '7', '--only', 'voice,avatar']);
  assert.deepEqual(scenarioNames(o), ['pages-fast', 'with-export', 'with-resize', 'with-scroll']);
  assert.deepEqual(o.gaps, [1000, 250, 0]);
  assert.equal(o.minutes, 2.5);
  assert.equal(o.seed, 7);
  assert.equal(o.withExport, 'add');
  assert.deepEqual(o.only, ['VOICE', 'AVATAR']);
});

test('parseArgs: bad input is refused with a plain message', () => {
  assert.throws(() => parseArgs(['--nope']), /unknown flag/);
  assert.throws(() => parseArgs(['--minutes']), /needs a value/);
  assert.throws(() => parseArgs(['--minutes', 'abc']), /number/);
  assert.throws(() => parseArgs(['--dry-run=1']), /does not take a value/);
  assert.throws(() => parseArgs(['--rest-probe', 'workspace_open']), /read-only/);
  assert.throws(() => parseArgs(['stray']), /unexpected/);
});

test('only the six named tools are allowed', () => {
  assert.deepEqual([...ALLOWED_TOOLS].sort(), ['export_queue_add', 'export_queue_list', 'export_queue_render_all', 'spend_guard_status', 'workspace_list', 'workspace_open']);
});

test('workspace ids come from the real src/types.ts', () => {
  const src = fs.readFileSync(path.join(here, '..', 'src', 'types.ts'), 'utf8');
  const ids = parseWorkspaceIdsFromTypes(src);
  for (const id of ['VOICE', 'AVATAR', 'WORLD_GEN', 'PREVIS', 'SCENE_MAP', 'SET_DESIGN', 'NODES', 'VIDEO_GEN', 'IMAGE_GEN']) assert.ok(ids.includes(id), id);
  assert.ok(ids.length > 40);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(parseWorkspaceIdsFromTypes('nothing'), []);
});

test('pagesFromWorkspaceList keeps available pages; filterPages applies only/skip and removes duplicates', () => {
  const list = { groups: [{ pages: [{ id: 'A', available: true }, { id: 'B', available: false }] }, { pages: [{ id: 'C' }, { id: 'A' }] }] };
  assert.deepEqual(pagesFromWorkspaceList(list), ['A', 'C', 'A']);
  assert.deepEqual(filterPages(['A', 'C', 'A', 'D'], {}), ['A', 'C', 'D']);
  assert.deepEqual(filterPages(['A', 'C', 'D'], { only: ['A', 'D'], skip: ['D'] }), ['A']);
});

test('shuffledOrder is repeatable per seed, keeps every page, and differs between rounds', () => {
  const pages = Array.from({ length: 30 }, (_, i) => `P${i}`);
  assert.deepEqual(shuffledOrder(pages, 5), shuffledOrder(pages, 5));
  assert.notDeepEqual(shuffledOrder(pages, 5), shuffledOrder(pages, 6));
  assert.deepEqual([...shuffledOrder(pages, 5)].sort(), [...pages].sort());
  assert.equal(pages[0], 'P0');
  const a = tourRound(pages, 0, { seed: 3, gaps: [1000, 250, 0] });
  const b = tourRound(pages, 1, { seed: 3, gaps: [1000, 250, 0] });
  const c = tourRound(pages, 3, { seed: 3, gaps: [1000, 250, 0] });
  assert.equal(a.gapMs, 1000);
  assert.equal(b.gapMs, 250);
  assert.equal(c.gapMs, 1000);
  assert.notDeepEqual(a.order, b.order);
  const x = makeRng(1)();
  assert.ok(x >= 0 && x < 1);
});

test('pickPageTarget ignores other pages, iframes and workers', () => {
  const targets = [
    { id: '1', type: 'page', url: 'https://discord.com/x', webSocketDebuggerUrl: 'ws://a' },
    { id: '2', type: 'iframe', url: 'file:///app/studio.html', webSocketDebuggerUrl: 'ws://b' },
    { id: '3', type: 'service_worker', url: 'file:///app/studio.html', webSocketDebuggerUrl: 'ws://c' },
    { id: '4', type: 'page', url: 'file:///app/dist/studio.html#/x', webSocketDebuggerUrl: 'ws://d' },
  ];
  assert.equal(pickPageTarget(targets).id, '4');
  assert.equal(pickPageTarget([targets[0]]), null);
  assert.equal(pickPageTarget(undefined), null);
});

test('pickRendererPid: the renderer whose CPU grew is the page; fallback is the largest working set', () => {
  const before = [{ type: 'browser', id: 1, cpuTime: 1 }, { type: 'renderer', id: 10, cpuTime: 5 }, { type: 'renderer', id: 11, cpuTime: 9 }, { type: 'gpu', id: 12, cpuTime: 2 }];
  const after = [{ type: 'browser', id: 1, cpuTime: 1.5 }, { type: 'renderer', id: 10, cpuTime: 5.01 }, { type: 'renderer', id: 11, cpuTime: 9.3 }, { type: 'gpu', id: 12, cpuTime: 2.1 }];
  const pick = pickRendererPid(before, after, {});
  assert.equal(pick.pid, 11);
  assert.equal(pick.how, 'cpu-delta');
  const flat = pickRendererPid(before, before, { 10: 300, 11: 900 });
  assert.equal(flat.pid, 11);
  assert.equal(flat.how, 'largest-working-set');
  assert.equal(pickRendererPid([], [], {}), null);
});

test('classifyLogLine knows the health, hang and crash lines', () => {
  assert.deepEqual(classifyLogLine('[2026-12-15T09:30:00.000Z] [health] the page was busy for 4210 ms on VOICE'), { kind: 'health-busy', ms: 4210, page: 'VOICE' });
  assert.deepEqual(classifyLogLine('[health] page memory 1480 MB (was 450 MB) on NODES'), { kind: 'health-memory', mb: 1480, wasMb: 450, page: 'NODES' });
  assert.equal(classifyLogLine('[health] page memory 700 MB').kind, 'health-memory');
  assert.equal(classifyLogLine('[x] window unresponsive').kind, 'unresponsive');
  assert.equal(classifyLogLine('[x] hang stack: the page was running script').kind, 'hang-stack');
  assert.equal(classifyLogLine('[x] render-process-gone reason=crashed exitCode=1').kind, 'renderer-gone');
  assert.equal(classifyLogLine('GPU process crash detected').kind, 'crash');
  assert.equal(classifyLogLine('[x] saved project'), null);
});

test('log chunks: partial last line is carried; hang-stack frames stay attached', () => {
  let r = splitLogChunk('', 'a\nb\nc');
  assert.deepEqual(r.lines, ['a', 'b']);
  assert.equal(r.carry, 'c');
  r = splitLogChunk(r.carry, 'd\r\ne\n');
  assert.deepEqual(r.lines, ['cd', 'e']);
  assert.equal(r.carry, '');
  const entries = relevantLogEntries([
    '[t] window unresponsive',
    '[t] hang stack: the page was running script',
    '  at renderGraph app/NodesCanvas.tsx:120',
    '  at (anonymous) app/index.js:1',
    '[t] unrelated',
    '  at not-a-frame x:1',
    '[t] [health] the page was busy for 2500 ms on NODES',
  ]);
  assert.deepEqual(entries.map((e) => e.kind), ['unresponsive', 'hang-stack', 'hang-frame', 'hang-frame', 'health-busy']);
});

test('evaluateVerdict: each rule fires on its own and a quiet state is no hang', () => {
  const quiet = { cdpSilentMs: 1200, restPendingMs: 0, restLatencyMs: 40, rendererMb: 900, newLogEntries: [] };
  const kinds = (s, o) => evaluateVerdict(s, o).reasons.map((r) => r.kind);
  assert.deepEqual(evaluateVerdict(quiet), { hang: false, reasons: [] });
  assert.deepEqual(kinds({ ...quiet, cdpSilentMs: 10000 }), ['page-stuck']);
  assert.equal(evaluateVerdict({ ...quiet, cdpSilentMs: 9999 }).hang, false);
  assert.deepEqual(kinds({ ...quiet, restLatencyMs: 10001 }), ['rest-slow']);
  assert.deepEqual(kinds({ ...quiet, restPendingMs: 12000 }), ['rest-slow']);
  assert.deepEqual(kinds({ ...quiet, rendererMb: 1401 }), ['memory']);
  assert.equal(evaluateVerdict({ ...quiet, rendererMb: 1401 }, { memLimitMb: 2000 }).hang, false);
  assert.deepEqual(kinds({ ...quiet, newLogEntries: [{ kind: 'unresponsive', line: 'window unresponsive' }] }), ['unresponsive-line']);
  assert.deepEqual(kinds({ ...quiet, newLogEntries: [{ kind: 'renderer-gone', line: 'render-process-gone' }] }), ['renderer-gone']);
  assert.equal(evaluateVerdict({ ...quiet, newLogEntries: [{ kind: 'health-busy', ms: 9000, line: 'x' }] }).hang, false);
  assert.equal(evaluateVerdict({}).hang, false);
  assert.equal(DEFAULTS.stuckMs, 10000);
});

const fake = (rows) => rows.map(([t, page, rendererMb, restMs, cdpMs]) => ({ t, page, rendererMb, gpuMb: 300, restMs, cdpMs }));

test('summarize and buildReport: peaks per page, slowest replies, busy lines over 2 s, last 60 samples', () => {
  const samples = fake([[0, 'VOICE', 450, 20, 5], [1000, 'AVATAR', 900, 400, 6], [2000, 'AVATAR', 1500, 90, 3000], [3000, 'NODES', 1200, 30, 4]]);
  const logs = relevantLogEntries(['[health] the page was busy for 2500 ms on AVATAR', '[health] the page was busy for 900 ms on NODES', '[x] window unresponsive']);
  const s = summarize(samples, logs);
  assert.equal(s.peakRendererMb, 1500);
  assert.deepEqual(s.peakRendererMbByPage, { VOICE: 450, AVATAR: 1500, NODES: 1200 });
  assert.equal(s.maxRendererGrowthIn30sMb, 1050);
  assert.equal(s.slowestRestMs, 400);
  assert.equal(s.slowestCdpMs, 3000);
  assert.equal(s.healthBusyOver2s, 1);
  assert.equal(s.unresponsiveLines, 1);

  const many = fake(Array.from({ length: 100 }, (_, i) => [i * 1000, 'X', 500, 10, 2]));
  const rep = buildReport({
    verdict: 'hang', reasons: [{ kind: 'memory', detail: 'd' }], options: { out: 'x.json' },
    startedAt: '2026-12-17T10:00:00.000Z', endedAt: '2026-12-17T10:01:40.000Z', samples: many, logEntries: logs,
    hangStack: { pause: ['at f a.js:1'] }, pageId: 'T1', currentPage: 'X', rendererPid: 42, rendererHow: 'cpu-delta',
  });
  assert.equal(rep.lastSamples.length, 60);
  assert.equal(rep.lastSamples[59].t, 99000);
  assert.equal(rep.durationS, 100);
  assert.equal(rep.page.targetId, 'T1');
  assert.equal(rep.processes.rendererPid, 42);
  assert.equal(rep.logLines.length, 3);
  assert.deepEqual(rep.hangStack.pause, ['at f a.js:1']);
  assert.doesNotThrow(() => JSON.stringify(rep));
  const ok = buildReport({ verdict: 'no hang', options: {}, startedAt: '2026-12-17T10:00:00.000Z', endedAt: '2026-12-17T10:00:01.000Z', samples: [] });
  assert.equal(ok.verdict, 'no hang');
  assert.equal(ok.hangStack, null);
});

test('planLines names the tools and the first rounds', () => {
  const o = parseArgs(['--pages-fast', '--with-export', 'add', '--gap-ms', '1000,0']);
  const lines = planLines(o, { pages: ['A', 'B', 'C'], source: 'test' }).join('\n');
  assert.match(lines, /workspace_open/);
  assert.match(lines, /export_queue_add then export_queue_render_all/);
  assert.match(lines, /round 0: gap 1000/);
  assert.match(lines, /round 1: gap 0/);
});

test('--dry-run prints the plan and exits 0 without a connect file or editor', () => {
  const r = spawnSync(process.execPath, [path.join(here, 'stress-hunt.mjs'), '--pages-fast', '--with-export', 'add', '--with-resize', '--with-scroll', '--dry-run', '--connect-file', path.join(os.tmpdir(), 'no-such-connect.json')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /DRY RUN/);
  assert.match(r.stdout, /VOICE/);
  assert.match(r.stdout, /workspace_open/);
});

test('REST shape: POST /tools/<name> with a Bearer token reaches a fake server', async () => {
  const seen = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      seen.push({ url: req.url, auth: req.headers.authorization, body });
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ result: { groups: [{ pages: [{ id: 'VOICE', available: true }] }] } }));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const res = await fetch(`http://127.0.0.1:${port}/api/tools/workspace_list`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer tok' }, body: '{}' });
  const json = await res.json();
  server.close();
  assert.equal(seen[0].url, '/api/tools/workspace_list');
  assert.equal(seen[0].auth, 'Bearer tok');
  assert.deepEqual(pagesFromWorkspaceList(json.result), ['VOICE']);
});

test('log tail: a growing file is read in whole lines from the start offset', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stress-log-'));
  const file = path.join(dir, 'diagnostics.log');
  fs.writeFileSync(file, 'old line\n');
  const offset = fs.statSync(file).size;
  fs.appendFileSync(file, '[t] [health] the page was busy for 3000 ms on VOICE\n[t] window unres');
  const chunk = fs.readFileSync(file).subarray(offset).toString('utf8');
  const { lines, carry } = splitLogChunk('', chunk);
  assert.deepEqual(relevantLogEntries(lines).map((e) => e.kind), ['health-busy']);
  assert.equal(carry, '[t] window unres');
  fs.rmSync(dir, { recursive: true, force: true });
});
