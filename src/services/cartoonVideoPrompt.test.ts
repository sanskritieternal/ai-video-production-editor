// Plan 52, P2-2: the regression test for the cartoon filming drift. "The Jar That Lied" (Visual Style "Bright 2D cartoon")
// was filmed as photoreal: the video prompt did not name the medium, carried the motion writer's photo words, and asked to
// "keep the same people". This test builds a cartoon shot's video prompt the way Filming does (motion prompt, the anchor
// sentence, then the per-model reshaping) and checks what reaches the model. It failed on the code before the fix.
import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptPromptForModel } from './promptStyle.ts';
import { resolveStyleLock } from './styleLock.ts';
import { continuityAnchorSentence } from './filmingAnchors.ts';
// Added with the fix; imported lazily so the P2-2 test above still runs (and fails) on the code before it.
const fixModules = async () => ({
  ...(await import('./promptStyle.ts')),
  ...(await import('./filmingLooks.ts')),
  ...(await import('./filmingStartFrame.ts')),
  ...(await import('./filmingAnchors.ts')),
  ...(await import('../knowledge/registry.ts')),
});

const MOTION_PROMPT = 'Cinematic, photorealistic. Shot on a 35mm lens with soft bokeh and gentle film grain. '
  + 'Mira lifts the glass jar from the shelf while Pip leans in to look. The camera slowly pushes in toward the jar.';
// What the Concept references say the two characters look like (P0-2); Filming passes it in as the looks line.
const LOOKS = 'Looks to keep: Mira: a small girl with a yellow raincoat and two black braids; Pip: a round green frog with orange cheeks.';
const FORBIDDEN = /photoreal|cinematic|\blens\b|bokeh|film grain|\bpeople\b/i;

test('P2-2: a cartoon project\'s video prompt names the medium at both ends, carries the looks and no photo words', () => {
  const lock = resolveStyleLock('Bright 2D cartoon');
  assert.ok(lock, 'the project style is a cartoon medium');
  const shot = { prompt: 'Mira lifts the jar', description: 'ACTION: Mira lifts the jar' };
  const anchor = continuityAnchorSentence(2, shot, { picturesSent: true });
  const prompt = adaptPromptForModel('veo-3.1-lite', `${MOTION_PROMPT} ${anchor}`, {
    kind: 'video', aspectRatio: '16:9', hasReferences: true, durationSeconds: 6, styleLock: lock, looks: LOOKS,
  });

  assert.ok(prompt.startsWith(`Art style: ${lock!.medium}.`), `the medium opens the prompt: ${prompt}`);
  const sentences = prompt.split(/(?<=\.)\s+/);
  assert.match(sentences[sentences.length - 1], new RegExp(`${lock!.medium} style\\.$`), `the medium closes the prompt: ${prompt}`);
  assert.match(prompt, /yellow raincoat/, 'Mira\'s look is in the prompt');
  assert.match(prompt, /round green frog/, 'Pip\'s look is in the prompt');
  assert.match(prompt, /Mira lifts the glass jar/, 'the action is kept');
  const found = prompt.match(new RegExp(FORBIDDEN.source, 'gi'));
  assert.equal(found, null, `no photo words or "people": found ${JSON.stringify(found)} in: ${prompt}`);
});

test('the lock is the last step too: lens, focus and sound words added after the reshaping are taken out, and a rerun adds nothing twice', async () => {
  const { adaptPromptForModel: adapt, lockVideoPrompt, appendShotKnowledge } = await fixModules();
  const lock = resolveStyleLock('Bright 2D cartoon')!;
  const shaped = adapt('veo-3.1-lite', MOTION_PROMPT, { kind: 'video', styleLock: lock, looks: LOOKS });
  // What Filming adds after the reshaping: the shot's framing and focus (and, for an older build, the lens preset), then sound.
  const finished = `${appendShotKnowledge(shaped, { compositionPresetId: 'thirds', apertureStop: 2 }, '85mm portrait lens, shallow depth of field')} Audio: soft birdsong.`;
  const sent = lockVideoPrompt(finished, lock, { looks: LOOKS });
  assert.ok(sent.startsWith(`Art style: ${lock.medium}.`));
  assert.ok(sent.endsWith(`${lock.medium} style.`), sent);
  assert.equal(sent.match(new RegExp(FORBIDDEN.source, 'gi')), null, sent);
  assert.match(sent, /rule of thirds/, 'framing that is not a lens stays');
  assert.match(sent, /Audio: soft birdsong\./);
  assert.equal(sent.match(/Art style:/g)?.length, 1);
  assert.equal(sent.match(/Looks to keep:/g)?.length, 1);
  assert.equal(lockVideoPrompt(sent, lock, { looks: LOOKS }), sent, 'running it again changes nothing');
  // Dialogue is quoted and never rewritten.
  const spoken = lockVideoPrompt('Mira says: "A cinematic lens, how lovely."', lock);
  assert.match(spoken, /Mira says: "A cinematic lens, how lovely\."/);
});

test('a photographic project\'s video prompt is not changed by the fix', async () => {
  const { adaptPromptForModel: adapt, lockVideoPrompt } = await fixModules();
  const real = 'Wide shot, 35mm lens. A woman walks through the market. Cinematic, photorealistic, soft bokeh.';
  assert.equal(resolveStyleLock('Photorealistic, 35mm film, natural light'), null);
  const before = adapt('veo-3.1-lite', real, { kind: 'video', aspectRatio: '16:9' });
  assert.equal(adapt('veo-3.1-lite', real, { kind: 'video', aspectRatio: '16:9', styleLock: null, looks: LOOKS }), before, 'no lock: looks and lock are ignored');
  assert.match(before, /35mm lens/);
  assert.match(before, /photorealistic/);
  assert.equal(lockVideoPrompt(before, null), before);
  for (const model of ['kling-v3-pro-i2v-fal', 'seedance-25-i2v-fal', 'hailuo-02', 'ltx-2']) {
    assert.doesNotMatch(adapt(model, real, { kind: 'video' }), /Art style:|Looks to keep:/, model);
  }
  // Sentences an earlier locked pass left in a saved prompt are taken out once the project is no longer locked.
  const lock = resolveStyleLock('Bright 2D cartoon')!;
  const saved = lockVideoPrompt('Mira waves.', lock, { looks: LOOKS });
  assert.equal(lockVideoPrompt(saved, null), 'Mira waves.');
});

test('the motion writer of a locked project is told the medium; an unlocked one gets the guide as before', async () => {
  const { promptStyleGuide } = await fixModules();
  const lock = resolveStyleLock('Bright 2D cartoon')!;
  const plain = promptStyleGuide('veo-3.1-lite', 'video');
  assert.equal(promptStyleGuide('veo-3.1-lite', 'video', null), plain);
  const locked = promptStyleGuide('veo-3.1-lite', 'video', lock);
  assert.ok(locked.startsWith(plain));
  assert.match(locked, /Bright 2D cartoon/);
});

test('the looks line comes from the Concept references of the shot\'s characters and place', async () => {
  const { filmingLooksLine } = await fixModules();
  const references = [
    { type: 'character', name: 'Mira', description: 'A small girl with a yellow raincoat and two black braids. She is curious.', recognitionSignature: '' },
    { type: 'character', name: 'Pip', description: 'Long text.', recognitionSignature: 'a round green frog with orange cheeks' },
    { type: 'character', name: 'Narrator', description: 'An old voice', voiceOnly: true },
    { type: 'character', name: 'Boru', description: 'A tall blue bear' },
    { type: 'environment', name: 'Jar Shop', description: 'A cramped shop full of "glass" jars on wooden shelves.' },
  ];
  const line = filmingLooksLine({ characters: ['mira', 'Pip', 'Narrator'], environment: 'The Jar Shop' }, references);
  assert.equal(line, 'Looks to keep: Mira: A small girl with a yellow raincoat and two black braids; Pip: a round green frog with orange cheeks; Jar Shop (the place): A cramped shop full of glass jars on wooden shelves.');
  assert.doesNotMatch(line, /Boru|Narrator|curious/);
  assert.equal(filmingLooksLine({ characters: ['Nobody'] }, references), '');
  assert.equal(filmingLooksLine({}, references), '');
});

test('P0-3: the anchor sentence never says "people" and is left out when no picture is sent', async () => {
  const { continuityAnchorSentence: anchor, stripContinuityAnchors } = await fixModules();
  const shot = { prompt: 'Mira lifts the jar', description: 'ACTION: Mira lifts the jar' };
  assert.equal(anchor(2, shot), 'Keep the same characters, place and objects as in the reference images.');
  assert.equal(anchor(2, shot, { picturesSent: false }), '');
  assert.equal(anchor(2, shot, { picturesSent: true }), anchor(2, shot));
  // A prompt saved by an earlier filming carries the old or the new sentence: it is taken out before the shot is shaped again.
  assert.equal(stripContinuityAnchors('Mira waves. Keep the same people, place and objects as in the reference images. Audio: birds.'), 'Mira waves. Audio: birds.');
  assert.equal(stripContinuityAnchors('Mira waves. Keep the same characters, place and objects as in the reference images.'), 'Mira waves.');
});

test('P0-4: a shot that needs a start frame and has none is stopped with a message before any request', async () => {
  const { missingStartFrameMessage, unreadableStartFrameMessage } = await fixModules();
  assert.match(missingStartFrameMessage('1.1', { needsStartFrame: true, hasStartFrame: false }) || '', /Shot 1\.1 has no frame to start from, so it was not filmed and nothing was sent/);
  assert.equal(missingStartFrameMessage('1.1', { needsStartFrame: true, hasStartFrame: true }), null);
  assert.equal(missingStartFrameMessage('1.1', { needsStartFrame: false, hasStartFrame: false }), null, 'a text-only model films from words');
  assert.equal(missingStartFrameMessage('1.1', { needsStartFrame: true, hasStartFrame: false, filmsFromReferences: true }), null, 'a references-only Burst Frame');
  assert.match(unreadableStartFrameMessage('2.5', { needsStartFrame: true, payload: { base64: '' } }) || '', /could not be read/);
  assert.match(unreadableStartFrameMessage('2.5', { needsStartFrame: true, payload: undefined }) || '', /could not be read/);
  assert.equal(unreadableStartFrameMessage('2.5', { needsStartFrame: true, payload: { base64: 'iVBORw0KGgo=' } }), null);
  assert.equal(unreadableStartFrameMessage('2.5', { needsStartFrame: false, payload: undefined }), null);
});
