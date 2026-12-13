import test from 'node:test';
import assert from 'node:assert/strict';
import { focusSetupTarget, openFoldedAncestors, setupTargetForChip, type FoldNode } from './setupReveal.ts';

const node = (tagName: string, parent: FoldNode | null = null, extra: Partial<FoldNode> = {}): FoldNode => ({ tagName, parentElement: parent, ...extra });

test('every closed details above a control is opened, open ones are left alone', () => {
  const outer = node('DETAILS', null, { open: false });
  const inner = node('DETAILS', outer, { open: true });
  const section = node('DETAILS', inner, { open: false });
  const box = node('DIV', section);
  assert.equal(openFoldedAncestors(box), 2);
  assert.equal(outer.open, true);
  assert.equal(section.open, true);
  assert.equal(openFoldedAncestors(box), 0);
});

test('focusing scrolls to the box, opens its folds and focuses the control inside', () => {
  const calls: string[] = [];
  const select = node('SELECT', null, { focus: () => calls.push('focus'), disabled: false });
  const folds = node('DETAILS', null, { open: false });
  const box = node('DIV', folds, { scrollIntoView: () => calls.push('scroll'), querySelector: () => select, setAttribute: (name) => calls.push(`attr:${name}`) });
  assert.equal(focusSetupTarget(box), true);
  assert.equal(folds.open, true);
  assert.deepEqual(calls, ['scroll', 'focus', 'attr:data-setup-flash']);
});

test('a disabled control is not focused: the box takes the focus instead, and a missing one is reported', () => {
  const calls: string[] = [];
  const select = node('SELECT', null, { focus: () => calls.push('select-focus'), disabled: true });
  const box = node('DIV', null, { scrollIntoView: () => calls.push('scroll'), querySelector: () => select, focus: () => calls.push('box-focus'), setAttribute: (name) => calls.push(`attr:${name}`) });
  assert.equal(focusSetupTarget(box), true);
  assert.deepEqual(calls, ['scroll', 'attr:tabindex', 'box-focus', 'attr:data-setup-flash']);
  assert.equal(focusSetupTarget(null), false);
});

test('the Voice chip points at the Voice select it shows, not at another tab', () => {
  assert.equal(setupTargetForChip('voice')?.target, 'filming.setup.voiceSource');
});
