// Checks that need a real computer (Windows or macOS), run against the built editor. No paid calls, no real keys, no extra packages (Node 22+).
//
//   npm ci && npm run build
//   node scripts/verify-on-machine.mjs
//
// It starts the editor with a throw-away profile and project folder, drives it through the local tool server and the page's debugging port,
// and writes `verify-report.md` and `verify-report.json` in the current folder. Paste the report back to the agent. Checks that cannot run here
// say SKIPPED with the reason; only a check that ran and gave the wrong answer says FAIL.
//
// What it covers: start-up on this OS and Electron version; the operating system's key store (O-04); managed keys switching on and off (APP-354);
// a reference rename keeping its shot links by id (APP-357). What it does not cover: export, Premiere/Resolve import, anything that spends money.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const results = [];
const record = (id, status, detail) => { results.push({ id, status, detail }); console.log(`${status.padEnd(7)} ${id}: ${detail}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms, step = 400) => { const end = Date.now() + ms; for (;;) { const v = await fn().catch(() => null); if (v) return v; if (Date.now() > end) return null; await sleep(step); } };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-editor-'));
const home = path.join(tmp, 'home'); const profile = path.join(tmp, 'profile'); const connectFile = path.join(tmp, 'connect.json');
fs.mkdirSync(home, { recursive: true });
const port = 9400 + Math.floor(Math.random() * 400);
let child = null;

const finish = (code) => {
  try { child?.kill(); } catch { /* already gone */ }
  const failed = results.filter((r) => r.status === 'FAIL').length;
  const md = [`# Machine check report`, ``, `- Date: ${new Date().toISOString()}`, `- OS: ${os.platform()} ${os.release()} (${os.arch()}), Node ${process.version}`, ``,
    `| Check | Result | Detail |`, `|---|---|---|`, ...results.map((r) => `| ${r.id} | ${r.status} | ${String(r.detail).replace(/\|/g, '/')} |`), ``,
    failed ? `${failed} check(s) FAILED.` : 'No check failed. SKIPPED means it did not run, not that it passed.'].join('\n');
  fs.writeFileSync('verify-report.md', md); fs.writeFileSync('verify-report.json', JSON.stringify({ os: os.platform(), node: process.version, results }, null, 2));
  console.log('\nWrote verify-report.md and verify-report.json');
  process.exit(code ?? (failed ? 1 : 0));
};

try {
  if (!fs.existsSync(path.join(root, 'dist'))) { record('build', 'FAIL', 'dist/ is missing: run `npm run build` first'); finish(1); }
  const electronPath = require('electron');
  child = spawn(electronPath, [root, `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`], {
    env: { ...process.env, NODE_OPTIONS: '', STUDIO_PACKAGED_TEST: '1', STUDIO_CONNECT_FILE: connectFile, HOME: home, USERPROFILE: home },
    stdio: 'ignore',
  });
  child.on('exit', (code) => { if (code) record('process', 'FAIL', `editor exited with code ${code}`); });

  const info = await until(async () => JSON.parse(fs.readFileSync(connectFile, 'utf8')), 90000, 1000);
  if (!info) { record('start', 'FAIL', 'the editor did not start or did not open its tool server within 90 s'); finish(1); }
  const call = async (name, args) => { const r = await fetch(`${info.apiUrl}/tools/${name}`, { method: 'POST', headers: { Authorization: `Bearer ${info.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) }); return r.json(); };

  const overview = await until(async () => { const r = await call('project_get_overview'); return r && r.ok !== false ? r : null; }, 60000, 1500);
  record('start', overview ? 'PASS' : 'FAIL', overview ? `editor started and answered a tool call on ${os.platform()}` : 'the editor started but the project tools did not answer');
  if (!overview) finish(1);

  // Page access over the debugging port, with the plain WebSocket that Node 22 has.
  const targets = await until(async () => { const t = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); return t.find((x) => x.type === 'page' && /studio\.html|index\.html/.test(x.url)) || null; }, 30000, 800);
  let evalPage = null;
  if (targets) {
    const ws = new WebSocket(targets.webSocketDebuggerUrl); let id = 0; const waiting = new Map();
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } };
    evalPage = (expression) => new Promise((res) => { id += 1; waiting.set(id, res); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); })
      .then((d) => (d.result?.exceptionDetails ? { error: d.result.exceptionDetails.text } : { value: d.result?.result?.value }));
  }

  // O-04 and APP-354: the key store and managed keys.
  if (!evalPage) { record('key store', 'SKIPPED', 'no page found on the debugging port'); }
  else {
    const avail = await evalPage('window.electron.secrets.available()');
    const hasStore = avail.value === true || avail.value?.available === true;
    if (!hasStore) record('key store', 'SKIPPED', `the operating system key store is not available here (${JSON.stringify(avail.value ?? avail.error)})`);
    else {
      const name = 'verify_dummy_api_key'; const dummy = 'sk-verify-not-a-real-key-0000';
      await evalPage(`window.electron.secrets.set(${JSON.stringify(name)}, ${JSON.stringify(dummy)})`);
      await sleep(300);
      const all = await evalPage('window.electron.secrets.loadAll()');
      const stored = JSON.stringify(all.value ?? {}).includes(dummy);
      const leaked = await evalPage(`Object.keys(localStorage).some((k) => localStorage.getItem(k) && localStorage.getItem(k).includes(${JSON.stringify(dummy)}))`);
      record('key store', stored && leaked.value === false ? 'PASS' : 'FAIL', `stored encrypted: ${stored}; copy in page storage: ${leaked.value}`);
      const on = await evalPage('window.electron.secrets.setManaged(true).then(() => window.electron.secrets.managedInfo())');
      const infoOn = on.value;
      const hasPlaceholder = !!infoOn?.enabled && typeof infoOn.placeholder === 'string' && infoOn.placeholder.length > 0 && !JSON.stringify(infoOn).includes(dummy);
      record('managed keys on', hasPlaceholder ? 'PASS' : 'FAIL', `enabled: ${infoOn?.enabled}; page sees a placeholder and not the key: ${hasPlaceholder}`);
      const off = await evalPage('window.electron.secrets.setManaged(false).then(() => window.electron.secrets.managedInfo())');
      record('managed keys off', off.value?.enabled === false ? 'PASS' : 'FAIL', `enabled after switching off: ${off.value?.enabled}`);
      await evalPage(`window.electron.secrets.remove(${JSON.stringify(name)})`);
    }
  }

  // APP-357: a reference rename keeps the shot links by id.
  const made = await call('project_upsert_reference', { type: 'character', name: 'Verify Mira', description: 'check character' });
  const miraId = made?.result?.reference?.id;
  if (!miraId) record('reference rename by id', 'SKIPPED', 'could not create the test reference through the tool server');
  else {
    await call('project_upsert_shots', { shots: [{ shot: 1, prompt: 'check', description: 'check', characters: ['Verify Mira'] }] });
    await sleep(1500);
    await call('project_upsert_reference', { id: miraId, name: 'Verify Mira Renamed' });
    // The shot list answer shows names only, so this checks the visible result: the shot follows the rename without being edited.
    const shot = await until(async () => {
      const s = await call('project_list_shots', { from: 1, to: 1 });
      const names = s?.result?.shots?.[0]?.characters;
      return Array.isArray(names) && names.includes('Verify Mira Renamed') ? names : null;
    }, 15000, 800);
    record('reference rename by id', shot ? 'PASS' : 'FAIL', shot ? `shot 1 now lists ${JSON.stringify(shot)} after the rename, without editing the shot` : 'shot 1 still holds the old name 15 s after the rename');
    await call('project_delete_shots', { numbers: [1] }).catch(() => undefined);
    await call('project_delete_reference', { id: miraId }).catch(() => undefined);
  }

  record('not covered', 'SKIPPED', 'export, play-back, Premiere/Resolve import and anything paid are not tested by this script');
  finish();
} catch (error) {
  record('script', 'FAIL', error instanceof Error ? error.message : String(error));
  finish(1);
}
