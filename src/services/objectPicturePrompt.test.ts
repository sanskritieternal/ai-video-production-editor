import assert from 'node:assert/strict';
import test from 'node:test';
import { buildObjectPicturePrompt, objectSubject, OBJECT_BACKGROUND, OBJECT_FRAMING, OBJECT_ONLY } from './objectPicturePrompt.ts';

const bell = {
  name: 'The Great Bell',
  prompt: 'huge bronze town bell hanging from thick wooden beams, green patina at the rim, polished 3D family animation look',
  description: 'A huge bronze bell hanging from thick beams in the tower, with a clapper inside.',
  consistencyLocks: [] as string[],
  consistencyNotes: '',
  leaveOut: '',
};

test('the subject is the card prompt with the family look and the style tail cleaned', () => {
  assert.equal(objectSubject(bell), 'huge bronze town bell hanging from thick wooden beams, green patina at the rim, polished 3D animation look');
  assert.equal(objectSubject({ name: 'Lantern', prompt: '', description: 'An old brass lantern' }), 'An old brass lantern');
  assert.equal(objectSubject({ name: 'Lantern', prompt: '', description: '' }), 'Lantern');
});

test('the prompt follows the character structure: subject, look, plain background, framing, only this object', () => {
  const p = buildObjectPicturePrompt(bell, { look: 'polished 3D animation look, butter-yellow, sky-blue and peach palette' });
  const parts = p.split('. ');
  assert.equal(parts[0], 'huge bronze town bell hanging from thick wooden beams, green patina at the rim, polished 3D animation look');
  assert.ok(p.includes('Rendered in polished 3D animation look, butter-yellow, sky-blue and peach palette'));
  assert.ok(p.includes(OBJECT_BACKGROUND) && p.includes(OBJECT_FRAMING) && p.endsWith(OBJECT_ONLY));
  assert.ok(p.indexOf(OBJECT_BACKGROUND) < p.indexOf(OBJECT_FRAMING) && p.indexOf(OBJECT_FRAMING) < p.indexOf(OBJECT_ONLY));
});

test('locks, notes, a state and the leave-out text are added after the "only this object" line', () => {
  const p = buildObjectPicturePrompt(
    { ...bell, consistencyLocks: ['green patina', 'bronze'], consistencyNotes: 'Same bell in every shot', leaveOut: 'chains, a bird' },
    { suffix: 'Prop state: silent, hanging still' },
  );
  assert.ok(p.includes('Prop state: silent, hanging still'));
  assert.ok(p.includes('Must keep consistent: green patina, bronze'));
  assert.ok(p.includes('Same bell in every shot'));
  assert.ok(p.endsWith('Do not include: chains, a bird'));
  assert.ok(p.indexOf(OBJECT_ONLY) < p.indexOf('Must keep consistent'));
});

test('nothing about people, text, family or the film\'s rules gets into the prompt', () => {
  const p = buildObjectPicturePrompt(bell, { look: 'polished 3D animation look' });
  assert.ok(!/family|figure|face|never|avoid|title|text|birds|children/i.test(p), p);
});
