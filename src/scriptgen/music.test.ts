import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { backupText, makeBackup, parseBackup, restoreBackup } from './backup.ts';
import { STARTER_MUSIC, cueAfterPicking, musicStyleOfCue, musicCueFor, musicForNiche, musicProblems, newMusicStyle, seedMusicIfNeeded, starterMusicItems, tagsOf } from './music.ts';
import { createMemoryBackend, createScriptGenStore } from './store.ts';

test('the starter styles are written once; deleting them all later is not undone', async () => {
  const store = createScriptGenStore(createMemoryBackend());
  assert.equal(await seedMusicIfNeeded(store), true);
  assert.equal((await store.music.list()).length, STARTER_MUSIC.length);
  for (const style of await store.music.list()) await store.music.remove(style.id);
  assert.equal(await seedMusicIfNeeded(store), false);
  assert.equal((await store.music.list()).length, 0);
});

test('a list the user already made is not topped up with the starter styles', async () => {
  const store = createScriptGenStore(createMemoryBackend());
  await store.music.put(newMusicStyle('mine', 'Mine', '2026-12-02T00:00:00.000Z'));
  await seedMusicIfNeeded(store);
  assert.deepEqual((await store.music.list()).map((style) => style.id), ['mine']);
});

test('music styles are added, edited and deleted like the other Library items', async () => {
  const store = createScriptGenStore(createMemoryBackend(), () => '2026-12-02T10:00:00.000Z');
  const id = await store.music.freeId('Soft flute');
  const made = { ...newMusicStyle(id, 'Soft flute', '2026-12-02T00:00:00.000Z'), words: 'flute', moods: tagsOf('calm, warm, calm,'), suitsNiches: ['Sanatan'] };
  await store.music.put(made);
  assert.equal(await store.music.freeId('Soft flute'), 'soft-flute-2');
  const saved = await store.music.saveEdit({ ...made, words: 'soft flute, slow' });
  assert.equal(saved.updatedAt, '2026-12-02T10:00:00.000Z');
  assert.deepEqual(saved.moods, ['calm', 'warm']);
  await store.music.remove(id);
  assert.equal(await store.music.get(id), null);
});

test('the cue text, the niche suggestions and the problems', () => {
  const [flute, , , epic] = starterMusicItems('2026-12-02T00:00:00.000Z');
  assert.equal(musicCueFor({ name: 'X', words: '  soft   flute ' }), 'soft flute');
  assert.equal(musicCueFor({ name: 'X', words: '' }), 'X');
  const split = musicForNiche([{ ...flute, suitsNiches: ['Sanatan'] }, { ...epic, suitsNiches: [] }], 'Sanatan');
  assert.deepEqual([split.suggested.map((s) => s.id), split.others.map((s) => s.id)], [['soft-flute'], ['epic-orchestral']]);
  assert.deepEqual(musicProblems({ name: ' ', words: '' }), ['Give the style a name.', 'Write the words for the music cue.']);
  assert.deepEqual(musicProblems({ name: 'A', words: 'b' }), []);
});

test('export everything carries the music styles and the aliases, and restore puts them back; an old backup without them still reads', async () => {
  const source = createScriptGenStore(createMemoryBackend());
  await source.music.put({ ...newMusicStyle('mine', 'Mine', '2026-12-02T00:00:00.000Z'), words: 'my words' });
  await source.saveSettings({ ...(await source.getSettings()), presetAliases: { golden_hour: 'golden' }, musicSeeded: true });
  const text = backupText(await makeBackup(source));
  const target = createScriptGenStore(createMemoryBackend());
  const result = await restoreBackup(target, parseBackup(text));
  assert.equal(result.restored.music, 1);
  assert.deepEqual((await target.music.list()).map((s) => s.id), ['mine']);
  const settings = await target.getSettings();
  assert.deepEqual(settings.presetAliases, { golden_hour: 'golden' });
  assert.equal(settings.musicSeeded, true);
  const old = JSON.stringify({ kind: 'script-generator-backup', version: 1, exportedAt: '', settings: null, niches: [], structures: [], styles: [], extras: [], runs: [] });
  assert.deepEqual(parseBackup(old).music, []);
  // a music style edited here is kept when the backup differs
  await target.music.put({ ...(await target.music.get('mine'))!, words: 'changed here' });
  const again = await restoreBackup(target, parseBackup(text));
  assert.equal(again.restored.music, 0);
  assert.equal((await target.music.get('mine'))!.words, 'changed here');
});

test('an existing settings row from before these fields still reads, with empty aliases', async () => {
  const backend = createMemoryBackend();
  await backend.put('settings', 'settings', { frameRules: { rules: [], minSeconds: 90, shotsPerCard: 1 }, variations: [], imports: [], backupBeforeRedo: true });
  const settings = await createScriptGenStore(backend).getSettings();
  assert.deepEqual(settings.presetAliases, {});
  assert.equal(settings.musicSeeded, false);
});

test('the shot step picks a style by its cue words and leaves the own text alone', () => {
  const styles = starterMusicItems('2026-12-02T00:00:00.000Z');
  const flute = styles[0];
  assert.equal(musicStyleOfCue(styles, ''), null);
  assert.equal(musicStyleOfCue(styles, musicCueFor(flute)), flute.id);
  assert.equal(musicStyleOfCue(styles, `${flute.words}, louder`), null, 'edited words are their own');
  assert.equal(musicStyleOfCue(styles, 'my own drums'), null);
  assert.equal(cueAfterPicking(styles, flute.id, 'old'), musicCueFor(flute));
  assert.equal(cueAfterPicking(styles, '', 'my own drums'), 'my own drums', 'Write my own keeps the text');
  assert.equal(cueAfterPicking(styles, 'deleted-style', 'old'), 'old');
});

test('a fresh library suggests music for the main niches (C-011)', () => {
  const styles = starterMusicItems('2026-12-06T00:00:00.000Z');
  const library = JSON.parse(readFileSync(new URL('./checker/fixtures/library.json', import.meta.url), 'utf8')) as { nicheIds: string[] };
  for (const niche of ['Sanatan', 'Ayurveda', 'Security_Crime', 'AI_Software_Tech', 'Food_Agriculture']) {
    assert.ok(musicForNiche(styles, niche).suggested.length >= 2, `${niche} has at least two suggestions`);
  }
  for (const style of styles) for (const niche of style.suitsNiches) assert.ok(library.nicheIds.includes(niche), `${style.id}: unknown niche ${niche}`);
  const sanatan = musicForNiche(styles, 'Sanatan').suggested.map((style) => style.id);
  assert.ok(sanatan.includes('sitar-tabla') && sanatan.includes('soft-flute'));
});
