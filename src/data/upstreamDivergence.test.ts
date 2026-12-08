// F-044: the list of files this fork keeps different from upstream must stay true and must be found from the policy document.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const doc = (name: string) => readFileSync(new URL(`../../docs/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('docs/UPSTREAM_DIVERGENCE.md names only electron files that exist, and the policy links to it', () => {
  const text = doc('UPSTREAM_DIVERGENCE.md');
  // Parts 1 to 3 name our own files; part 4 onwards names upstream-only files, which are not expected here.
  const ours = text.slice(0, text.indexOf('\n## 4.'));
  assert.ok(ours.length > 1000 && ours.length < text.length);
  const paths = [...new Set([...ours.matchAll(/`(electron\/[A-Za-z0-9._/-]+\.(?:js|plist))`/g)].map((match) => match[1]))];
  assert.ok(paths.length >= 12, 'the list names the guard files');
  for (const path of paths) assert.ok(existsSync(new URL(`../../${path}`, import.meta.url)), `${path} is named in the list but does not exist`);
  for (const guard of ['ipc-sender-guard', 'secure-network-proxy', 'navigation-guard', 'trash-guard', 'project-file-recovery']) {
    assert.ok(text.includes(`electron/${guard}.js`), `${guard} is listed`);
  }
  assert.match(doc('UPSTREAM_UPDATE_POLICY.md'), /\]\(UPSTREAM_DIVERGENCE\.md\)/);
});

test('the protections the list states are still in electron/main.js', () => {
  const main = readFileSync(new URL('../../electron/main.js', import.meta.url), 'utf8');
  assert.match(main, /require\('\.\/ipc-sender-guard'\)\.installIpcSenderGuard/);
  assert.ok(!main.split('\n').some((line) => !/^\s*\/\//.test(line) && /\bshell:\s*true/.test(line)), 'no process is started through a shell');
  assert.ok((main.match(/sandbox:\s*true/g) || []).length >= 2, 'the main window and the PDF window are sandboxed');
});
