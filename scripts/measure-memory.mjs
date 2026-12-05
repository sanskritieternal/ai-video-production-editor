// Memory of the running editor with a project of N shots (L-20). Needs a built editor (npm run build).
//   node scripts/measure-memory.mjs [100 1000 5000]
// Each size gets its own start with a throw-away profile; writes qa-reports/scale/memory-<date>.json. No provider calls.
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { syntheticProjectJson } from '../src/services/syntheticProject.ts';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sizes = process.argv.slice(2).map(Number).filter(Boolean);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (fn, ms) => { const end = Date.now() + ms; for (;;) { const value = await fn().catch(() => null); if (value) return value; if (Date.now() > end) throw new Error('timed out'); await sleep(700); } };

/** Working set of the editor's whole process tree, in MB (Windows and Unix). */
const treeMemoryMB = (pid) => {
  if (process.platform === 'win32') {
    const rows = JSON.parse(execFileSync('powershell', ['-NoProfile', '-Command', 'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,WorkingSetSize | ConvertTo-Json -Compress'], { maxBuffer: 1 << 26 }).toString());
    const ids = new Set([pid]);
    for (let grew = true; grew;) { grew = false; for (const row of rows) if (ids.has(row.ParentProcessId) && !ids.has(row.ProcessId)) { ids.add(row.ProcessId); grew = true; } }
    return Math.round(rows.filter((row) => ids.has(row.ProcessId)).reduce((sum, row) => sum + row.WorkingSetSize, 0) / 1048576);
  }
  const rows = execFileSync('ps', ['-A', '-o', 'pid=,ppid=,rss=']).toString().trim().split('\n').map((line) => line.trim().split(/\s+/).map(Number));
  const ids = new Set([pid]);
  for (let grew = true; grew;) { grew = false; for (const [id, parent] of rows) if (ids.has(parent) && !ids.has(id)) { ids.add(id); grew = true; } }
  return Math.round(rows.filter(([id]) => ids.has(id)).reduce((sum, [, , rss]) => sum + rss, 0) / 1024);
};

const measure = async (shots) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'editor-memory-'));
  const home = path.join(tmp, 'home'); const folder = path.join(tmp, 'project'); const connect = path.join(tmp, 'connect.json');
  fs.mkdirSync(home, { recursive: true }); fs.mkdirSync(folder, { recursive: true });
  const text = JSON.stringify(syntheticProjectJson({ shots }));
  fs.writeFileSync(path.join(folder, 'project.json'), text);
  const port = 9300 + Math.floor(Math.random() * 90);
  const child = spawn(require('electron'), [root, `--remote-debugging-port=${port}`, `--user-data-dir=${path.join(tmp, 'profile')}`], { env: { ...process.env, NODE_OPTIONS: '', STUDIO_PACKAGED_TEST: '1', STUDIO_CONNECT_FILE: connect, HOME: home, USERPROFILE: home }, stdio: 'ignore' });
  try {
    const info = await until(async () => JSON.parse(fs.readFileSync(connect, 'utf8')), 90000);
    const call = async (name, body = {}) => (await (await fetch(`${info.apiUrl}/tools/${name}`, { method: 'POST', headers: { Authorization: `Bearer ${info.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json()).result;
    await until(async () => call('project_get_overview'), 60000);
    const page = await until(async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((entry) => entry.type === 'page' && /studio|index/.test(entry.url)), 30000);
    const socket = new WebSocket(page.webSocketDebuggerUrl); await new Promise((resolve) => { socket.onopen = resolve; });
    let id = 0;
    const send = (method, params = {}) => new Promise((resolve) => { const mine = ++id; const on = (message) => { const data = JSON.parse(message.data); if (data.id === mine) { socket.removeEventListener('message', on); resolve(data.result); } }; socket.addEventListener('message', on); socket.send(JSON.stringify({ id: mine, method, params })); });
    const heapMB = async () => { await send('HeapProfiler.collectGarbage'); return Math.round((await send('Runtime.getHeapUsage')).usedSize / 1048576); };
    await sleep(8000);
    const before = { heapMB: await heapMB(), processMB: treeMemoryMB(child.pid) };
    const opened = await call('project_open', { folderPath: folder });
    await sleep(6000);
    await call('project_open_phase', { phase: 'storyboard' });
    await sleep(8000);
    const after = { heapMB: await heapMB(), processMB: treeMemoryMB(child.pid) };
    socket.close();
    return { shots, listedShots: opened?.shots, projectJsonMB: Math.round((text.length / 1048576) * 10) / 10, emptyHeapMB: before.heapMB, openHeapMB: after.heapMB, emptyProcessesMB: before.processMB, openProcessesMB: after.processMB };
  } finally {
    child.kill();
    await sleep(2500);
  }
};

const rows = [];
for (const shots of sizes.length ? sizes : [100, 1000, 5000]) { rows.push(await measure(shots)); console.log(JSON.stringify(rows.at(-1))); }
const stamp = new Date().toISOString();
fs.mkdirSync(path.join(root, 'qa-reports', 'scale'), { recursive: true });
fs.writeFileSync(path.join(root, 'qa-reports', 'scale', `memory-${stamp.slice(0, 10)}.json`), `${JSON.stringify({ measuredAt: stamp, os: `${os.platform()} ${os.release()}`, rows }, null, 2)}\n`);
