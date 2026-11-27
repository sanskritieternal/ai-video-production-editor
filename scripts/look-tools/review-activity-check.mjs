// APP-112 live: the Gemini Continuity Review listed under Activity with progress and a Stop button.
// Isolated profile, dummy Gemini key, a stand-in for the Gemini service (valid slow answers, or 429). No real calls, no credits.
// Usage: node scripts/look-tools/review-activity-check.mjs <path to the editor exe> <ok | stop | quota>
// Modes: ok = slow valid answers (6 shots), stop = press Stop review at shot 3, quota = every request answers 429.
// Re-run it with the real key (replace the stand-in by deleting the fetch override) when the Gemini key has quota (APP-111).
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { callTool, sleep, repoRoot } from './common.mjs';
import { connect } from './cdp.mjs';

const [exe, mode] = process.argv.slice(2);
const here = join(tmpdir(), 'review-activity-check'); // profile and project live in the temp folder, not in the repository
mkdirSync(here, { recursive: true });
const profile = join(here, `profile-${mode}`); const connectFile = join(here, `connect-${mode}.json`);
rmSync(profile, { recursive: true, force: true }); rmSync(connectFile, { force: true }); mkdirSync(profile, { recursive: true });
const env = { ...process.env, STUDIO_USER_DATA_DIR: profile, STUDIO_CONNECT_FILE: connectFile, STUDIO_PACKAGED_TEST: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const child = spawn(exe, ['--remote-debugging-port=39517'], { env, detached: true, stdio: 'ignore' });
child.unref();
await sleep(30000);
process.env.STUDIO_CONNECT_FILE = connectFile;
const say = (l, v) => console.log(`[${mode}] ${l}:`, typeof v === 'string' ? v : JSON.stringify(v));
try {
  const pictures = ['ink-wash', 'woodcut-print', 'storybook-illustration', 'flat-vector-explainer', 'claymation', 'anime-90s'].map((n) => resolve(repoRoot, 'src', 'assets', 'styles', 'looks', `${n}.jpg`).split(String.fromCharCode(92)).join('/'));
  await callTool('project_new', { name: `Review activity ${mode}`, folderPath: join(here, `project-${mode}`).split('\\').join('/') }, 120000);
  say('upsert', JSON.stringify(await callTool('project_upsert_shots', { replace: true, shots: pictures.map((imagePath, i) => ({ shot: i + 1, sceneNumber: 1, sceneShotNumber: i + 1, prompt: `Shot ${i + 1}: a woman walks across a market square`, imagePath })) })).slice(0, 200));
  say('phase', JSON.stringify(await callTool('project_open_phase', { phase: 'review' })).slice(0, 200));
  await sleep(3000);
  const page = await connect(39517);
  await page.evaluate(`(() => {
    localStorage.setItem('gemini_api_key', 'test-key-not-real');
    window.__gem = 0;
    const real = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : (input && input.url) || String(input);
      if (url.includes('generativelanguage.googleapis.com')) {
        window.__gem += 1;
        if (${JSON.stringify(mode)} === 'quota') return new Response(JSON.stringify({ error: { code: 429, message: 'You exceeded your current quota, please check your plan and billing details.', status: 'RESOURCE_EXHAUSTED' } }), { status: 429, headers: { 'content-type': 'application/json' } });
        await new Promise((r) => setTimeout(r, 6000));
        const verdict = { score: 90, status: 'aligned', summary: 'Stand-in answer: the frame matches.', issues: [], promptFix: '', needsReverseAngle: false, reverseYaw: 0, reverseReason: '' };
        return new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify(verdict) }] }, finishReason: 'STOP', index: 0 }] }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return real(input, init);
    };
  })()`);
  await sleep(3000);
  say('review buttons', await page.evaluate(`[...document.querySelectorAll('button')].filter((b) => /ontinuity|Review/.test(b.innerText)).map((b) => b.innerText.trim().slice(0, 50) + ' disabled=' + b.disabled)`));
  say('page start', await page.evaluate(`document.body.innerText.slice(0, 200).replace(/\\n+/g, ' | ')`));
  const clicked = await page.evaluate(`(() => { const b = [...document.querySelectorAll('button')].find((x) => /Gemini Continuity Review/.test(x.innerText) && !x.disabled); if (!b) return null; b.scrollIntoView({ block: 'center' }); b.click(); return b.innerText.trim(); })()`);
  say('clicked', clicked);
  // open the Activity panel
  await sleep(1500);
  say('activity toggle', await page.evaluate(`(() => { const b = document.querySelector('.toolbar-activity'); if (!b) return 'no toggle'; const label = b.innerText.trim(); if (b.getAttribute('aria-pressed') !== 'true') b.click(); return label; })()`));
  await sleep(1500);
  const rows = () => page.evaluate(`[...document.querySelectorAll('.task-row')].map((r) => r.innerText.replace(/\\n+/g, ' | ')).filter((t) => /Continuity/.test(t))`);
  const started = Date.now(); let stopped = false; const seen = new Set();
  while (Date.now() - started < 120000) {
    const r = await rows();
    if (!seen.has('dbg')) { seen.add('dbg'); say('task rows total', await page.evaluate(`[...document.querySelectorAll('.task-row, [aria-label=Tasks]')].map((e) => e.className + ': ' + e.innerText.slice(0, 80).split(String.fromCharCode(10)).join(' | '))`)); say('activity buttons', await page.evaluate(`[...document.querySelectorAll('button')].filter((x) => /Activity/.test((x.innerText || '') + (x.getAttribute('aria-label') || ''))).map((x) => (x.innerText || x.getAttribute('aria-label')).trim().slice(0, 40))`)); }
    const line = r[0] || '(no Continuity row in Activity)';
    if (!seen.has(line)) { seen.add(line); say(`${Math.round((Date.now() - started) / 1000)}s Activity`, line); }
    if (mode === 'stop' && !stopped && /Shot 3 of 6/.test(line)) {
      say('click Stop review', await page.evaluate(`(() => { const b = [...document.querySelectorAll('.task-row')].find((r) => /Continuity/.test(r.innerText))?.querySelector('.task-row__action'); if (b) { b.click(); return b.innerText; } return 'no button'; })()`));
      stopped = true;
    }
    const reqs = await page.evaluate('window.__gem');
    const running = await page.evaluate(`[...document.querySelectorAll('button')].some((x) => /Reviewing/.test(x.innerText))`);
    if (!running && reqs > 0 && Date.now() - started > 8000) break;
    if (reqs === 0 && Date.now() - started > 30000) break;
    await sleep(1500);
  }
  await sleep(2500);
  say('final Activity', (await rows())[0] || '(none)');
  say('Gemini requests made', await page.evaluate('window.__gem'));
  say('review button after', await page.evaluate(`([...document.querySelectorAll('button')].find((x) => /Gemini Continuity Review|Reviewing/.test(x.innerText)) || {}).innerText`));
  page.close();
} catch (e) { say('FAILED', String(e.message).slice(0, 220)); }
finally { try { execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: 'ignore' }); console.log(`[${mode}] test instance stopped`); } catch (e) { console.log('taskkill', String(e.message).slice(0, 60)); } }
