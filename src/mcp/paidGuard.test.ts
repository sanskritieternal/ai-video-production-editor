import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { confirmSpending } from './paidGuard.ts';
import { resetPaidApprovalForTests, setPaidToolApprover } from './paidApproval.ts';

test('a call that spends on some engines needs confirm and the person in the editor', async () => {
  try {
    let asked = 0;
    setPaidToolApprover(async () => { asked += 1; return true; });
    await assert.rejects(confirmSpending('voice_speak', {}, 'Speech'), /confirm: true/);
    assert.equal(asked, 0, 'no question without confirm');
    await assert.rejects(confirmSpending('voice_speak', { confirm: true }, 'Speech'), /Waiting for approval/);
    await new Promise((resolve) => setTimeout(resolve, 0));
    await confirmSpending('voice_speak', { confirm: true }, 'Speech');
    assert.equal(asked, 1);
  } finally {
    resetPaidApprovalForTests();
  }
});

test('no voice tool spends on confirm alone', () => {
  const source = readFileSync(new URL('./modules/voiceScriptFlowTools.ts', import.meta.url), 'utf8');
  assert.ok(!/requireConfirm\(/.test(source), 'use confirmSpending in the voice tools');
});
