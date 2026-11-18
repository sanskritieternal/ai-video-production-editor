import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

// Areas already moved off native dialogs. A native alert() or confirm() freezes every agent call while it is open.
const MIGRATED_FILES = ['../App.tsx', '../workspaces/PluginsWorkspace.tsx', '../components/AppDialogHost.tsx'];

test('migrated files do not call the native alert, confirm or prompt', () => {
  for (const relative of MIGRATED_FILES) {
    const source = readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const hits = source
      .split('\n')
      .map((line, index) => ({ line, number: index + 1 }))
      .filter(({ line }) => !/^\s*(\/\/|\*|\/\*)/.test(line))
      .filter(({ line }) => /(^|[^.\w])(window\.)?(alert|confirm|prompt)\(/.test(line));
    assert.deepEqual(hits.map(({ number, line }) => `${relative}:${number} ${line.trim()}`), []);
  }
});
