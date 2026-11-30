import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMERCIAL_SUBJECTS, directorRulesFor, getCommercialSubject } from './commercialSubjects.ts';

const FORMAT_RULES: Record<string, string[]> = { commercial: ['Every shot sells one idea.'], microdrama: ['Vertical.'] };

test('six subjects, each with a name, a hint and one rule that fits a prompt line (APP-191)', () => {
  assert.deepEqual(COMMERCIAL_SUBJECTS.map((s) => s.id), ['product', 'fashion', 'food', 'sports', 'automotive', 'real-estate']);
  for (const subject of COMMERCIAL_SUBJECTS) {
    assert.ok(subject.label && subject.hint, subject.id);
    assert.ok(subject.rule.length > 60 && subject.rule.length < 420, `${subject.id} rule length ${subject.rule.length}`);
    assert.ok(!/\n/.test(subject.rule), subject.id);
  }
  assert.equal(new Set(COMMERCIAL_SUBJECTS.map((s) => s.id)).size, COMMERCIAL_SUBJECTS.length);
});

test('a subject adds its line to a Commercial film and to nothing else', () => {
  const withSubject = directorRulesFor(FORMAT_RULES, 'commercial', 'food');
  assert.equal(withSubject.length, 2);
  assert.equal(withSubject[0], 'Every shot sells one idea.');
  assert.equal(withSubject[1], getCommercialSubject('food')!.rule);
  assert.deepEqual(directorRulesFor(FORMAT_RULES, 'microdrama', 'food'), ['Vertical.']);
  assert.deepEqual(directorRulesFor(FORMAT_RULES, 'feature', 'food'), []);
});

test('no subject, or one that is not known, leaves Commercial as it was', () => {
  assert.deepEqual(directorRulesFor(FORMAT_RULES, 'commercial'), ['Every shot sells one idea.']);
  assert.deepEqual(directorRulesFor(FORMAT_RULES, 'commercial', ''), ['Every shot sells one idea.']);
  assert.deepEqual(directorRulesFor(FORMAT_RULES, 'commercial', 'underwater'), ['Every shot sells one idea.']);
  assert.equal(getCommercialSubject(undefined), undefined);
});
