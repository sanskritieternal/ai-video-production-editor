import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MAX_VISIBLE_NOTICES,
  answerConfirmation,
  confirmAction,
  dismissNotice,
  getDialogState,
  getPendingConfirmations,
  inferNoticeTone,
  notify,
  promptText,
  resetDialogsForTest,
  subscribeDialogs,
} from './appDialogs.ts';

test('a notice gets its tone from the wording; errors stay, plain info does not', () => {
  resetDialogsForTest();
  assert.equal(inferNoticeTone('Project save failed: disk full'), 'error');
  assert.equal(inferNoticeTone('Select a clip first.'), 'warning');
  assert.equal(inferNoticeTone('Timeline imported.'), 'info');
  notify('Project save failed: disk full');
  notify('Timeline imported.');
  const [error, info] = getDialogState().notices;
  assert.equal(error.sticky, true);
  assert.equal(info.sticky, false);
});

test('the same notice twice does not stack, and the list is capped', () => {
  resetDialogsForTest();
  const first = notify('Select a clip first.');
  const second = notify('Select a clip first.');
  assert.equal(first, second);
  assert.equal(getDialogState().notices.length, 1);
  for (let i = 0; i < MAX_VISIBLE_NOTICES + 3; i += 1) notify(`Notice ${i}`);
  assert.equal(getDialogState().notices.length, MAX_VISIBLE_NOTICES);
  dismissNotice(getDialogState().notices[0].id);
  assert.equal(getDialogState().notices.length, MAX_VISIBLE_NOTICES - 1);
});

test('notices with the same key replace each other, so an old warning does not sit under the newer result (APP-727)', () => {
  resetDialogsForTest();
  notify('No shot has a clip on the Timeline yet.', { tone: 'warning', key: 'cue-plan' });
  notify('Something else entirely.', { tone: 'warning' });
  notify('0 transitions set. 2 shots have no clip.', { tone: 'warning', key: 'cue-plan' });
  notify('2 transitions set on the Timeline.', { tone: 'success', key: 'cue-plan' });
  const messages = getDialogState().notices.map((notice) => notice.message);
  assert.deepEqual(messages, ['Something else entirely.', '2 transitions set on the Timeline.']);
  // the same message again still refreshes instead of stacking
  notify('2 transitions set on the Timeline.', { tone: 'success', key: 'cue-plan' });
  assert.equal(getDialogState().notices.length, 2);
  // a notice without a key is never replaced
  notify('Another plain one.', { tone: 'warning' });
  notify('Newest.', { tone: 'success', key: 'cue-plan' });
  assert.deepEqual(getDialogState().notices.map((notice) => notice.message), ['Something else entirely.', 'Another plain one.', 'Newest.']);
});

test('a confirmation waits for an answer and nothing after it runs early', async () => {
  resetDialogsForTest();
  const unsubscribe = subscribeDialogs(() => {});
  const order: string[] = [];
  const flow = (async () => {
    order.push('asked');
    const ok = await confirmAction('Replace the timeline?', { confirmLabel: 'Replace', danger: true });
    order.push(ok ? 'replaced' : 'kept');
  })();
  await Promise.resolve();
  assert.deepEqual(order, ['asked']);
  const [pending] = getPendingConfirmations();
  assert.equal(pending.message, 'Replace the timeline?');
  assert.equal(pending.confirmLabel, 'Replace');
  assert.equal(answerConfirmation(pending.id, true), true);
  await flow;
  assert.deepEqual(order, ['asked', 'replaced']);
  assert.equal(getPendingConfirmations().length, 0);
  // Answering twice does nothing.
  assert.equal(answerConfirmation(pending.id, false), false);
  unsubscribe();
});

test('two questions queue in order and each gets its own answer', async () => {
  resetDialogsForTest();
  const unsubscribe = subscribeDialogs(() => {});
  const first = confirmAction('First?');
  const second = confirmAction('Second?');
  const pending = getPendingConfirmations();
  assert.deepEqual(pending.map((entry) => entry.message), ['First?', 'Second?']);
  answerConfirmation(pending[1].id, true);
  answerConfirmation(pending[0].id, false);
  assert.deepEqual(await Promise.all([first, second]), [false, true]);
  unsubscribe();
});

test('with no host on the page a confirmation resolves instead of hanging', async () => {
  resetDialogsForTest();
  assert.equal(await confirmAction('Anyone there?'), false);
});

// A native alert(), confirm() or prompt() freezes every agent call while it is open, so none may come back.
/** Every source file under src, apart from tests and the helper that holds the native fallback. */
const sourceFiles = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = join(dir, entry.name);
  if (entry.isDirectory()) return sourceFiles(full);
  if (!/\.(ts|tsx)$/.test(entry.name) || /\.test\.tsx?$/.test(entry.name) || entry.name === 'appDialogs.ts') return [];
  return [full];
});

test('no source file calls the native alert, confirm or prompt', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const files = sourceFiles(root);
  assert.ok(files.length > 100, 'the scan should cover the whole src folder');
  const hits = files.flatMap((file) => readFileSync(file, 'utf8')
    .split('\n')
    .map((line, index) => ({ line, number: index + 1 }))
    .filter(({ line }) => !/^\s*(\/\/|\*|\/\*)/.test(line))
    .filter(({ line }) => /(^|[^.\w])(window\.)?(alert|confirm|prompt)\(/.test(line))
    .map(({ number, line }) => `${relative(root, file)}:${number} ${line.trim()}`));
  assert.deepEqual(hits, []);
});

test('a text question resolves the typed text, and null on cancel', async () => {
  resetDialogsForTest();
  const stop = subscribeDialogs(() => {});
  const asked = promptText('Name for this layout:', { defaultValue: 'Wide', confirmLabel: 'Save' });
  const [open] = getDialogState().confirmations;
  assert.deepEqual(open.input, { defaultValue: 'Wide', placeholder: '' });
  assert.equal(getPendingConfirmations()[0].expectsText, true);
  answerConfirmation(open.id, true, 'Review layout');
  assert.equal(await asked, 'Review layout');

  const cancelled = promptText('Name:');
  answerConfirmation(getDialogState().confirmations[0].id, false, 'ignored');
  assert.equal(await cancelled, null);

  const empty = promptText('Name:');
  answerConfirmation(getDialogState().confirmations[0].id, true);
  assert.equal(await empty, '', 'confirming an empty field is an empty answer, not a cancel');
  stop();
});

test('notices are also written to a log that can be read after they fade, with repeats counted, newest last, and cleared (audit A-019)', async () => {
  const { notify, getNoticeLog, clearNoticeLog, MAX_LOGGED_NOTICES } = await import('./appDialogs.ts');
  clearNoticeLog();
  notify('Saved.', { tone: 'success' });
  notify('Could not reach the server.', { tone: 'error' });
  notify('Could not reach the server.', { tone: 'error' });
  const log = getNoticeLog();
  assert.deepEqual(log.map((entry) => [entry.message, entry.tone, entry.count]), [['Saved.', 'success', 1], ['Could not reach the server.', 'error', 2]]);
  for (let i = 0; i < MAX_LOGGED_NOTICES + 10; i += 1) notify(`Message ${i}`, { tone: 'info' });
  assert.equal(getNoticeLog().length, MAX_LOGGED_NOTICES);
  assert.equal(getNoticeLog()[getNoticeLog().length - 1].message, `Message ${MAX_LOGGED_NOTICES + 9}`);
  clearNoticeLog();
  assert.equal(getNoticeLog().length, 0);
});
