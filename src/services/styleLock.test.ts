import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

import { styleLockLead, styleLockTrail, isPictureTerm, fitSettingLabel, unknownLookIds, moodboardLook, MOODBOARD_LOOK_ONLY_CATEGORIES, worldExclusions, buildWorldLook, joinStyleParts, resolveStyleLock, splitLookNotes, stripPhotoWording, styleLockFromBrief, styleLockWriterNote } from './styleLock.ts';
import { adaptPromptForModel, promptStyleGuide } from './promptStyle.ts';

const MINIATURE = 'Classical Indian miniature painting, 16:9, saffron, deep blue and gold palette, soft golden light, fine gold linework';
const LOCK = resolveStyleLock(MINIATURE);

const SHOT = [
  MINIATURE,
  'Dadi lights the lamp at the tulsi while Kanha folds his hands',
  'Medium shot, 85mm portrait lens, shallow depth of field with bokeh',
  'shot on ARRI Alexa 35, cinematic digital, high dynamic range',
  'Photorealistic cinematic film still, subtle grain',
].join('. ');

test('a painted or illustrated style locks to its medium', () => {
  assert.deepEqual(LOCK, { medium: 'Classical Indian miniature painting' });
  assert.equal(resolveStyleLock('hand-painted animation, warm light')?.medium, 'hand-painted animation');
  assert.equal(resolveStyleLock('', 'Miniature-painting look throughout. Saffron and gold')?.medium, 'Miniature-painting');
});

test('photographic styles and photographed crafts do not lock', () => {
  assert.equal(resolveStyleLock('Cinematic, moody neon'), null);
  assert.equal(resolveStyleLock('Photorealistic cinematic, painterly light'), null);
  assert.equal(resolveStyleLock('stop motion animation, plasticine textures'), null);
  assert.equal(resolveStyleLock('Origami World style, macro photography'), null);
  assert.equal(resolveStyleLock(''), null);
});

test('a photographic project is not locked by a medium word used for something else', () => {
  // A real project's style: the "animated explanatory diagrams" far down the list must not lock a documentary.
  const documentary = '16:9 cinematic observational documentary, 24fps feel, warm golden dawn, earthy greens and ochre, subtle film grain, tactile macro imagery, slow deliberate camera, real contemporary Indian life, elegant animated explanatory diagrams. Calm English documentary narration';
  assert.equal(resolveStyleLock(documentary), null);
  assert.equal(resolveStyleLock('Victorian drawing room, candlelit, moody'), null);
  assert.equal(resolveStyleLock('Charcoal and teal palette, cinematic'), null);
  assert.equal(resolveStyleLock('Gothic cathedral interiors, stained glass light, cinematic'), null);
  assert.equal(resolveStyleLock('An animated crowd, cinematic realism'), null);
  // A medium that only shows up late in the list is treated as a detail, not as the project's medium.
  assert.equal(resolveStyleLock('Warm, nostalgic, soft golden light, hand-drawn 2D animation'), null);
  // "realistic" next to a medium in the same clause still means the medium.
  assert.equal(resolveStyleLock('Semi-realistic digital painting, soft light')?.medium, 'Semi-realistic digital painting');
});

test('the prompt writers read the lock the editor decided on from the style text', () => {
  const brief = `Warm, nostalgic, golden light\n${styleLockWriterNote({ medium: 'watercolor illustration' })}`;
  assert.deepEqual(styleLockFromBrief(brief), { medium: 'watercolor illustration' });
  assert.equal(styleLockFromBrief('Cinematic, moody neon'), null);
});

test('the first clause that settles it wins, and "not photorealistic" is not a photo style', () => {
  assert.equal(resolveStyleLock('Not photorealistic, hand-drawn anime')?.medium, 'hand-drawn anime');
  // The project's own Visual Style outranks a World look preset.
  assert.equal(resolveStyleLock('watercolor illustration', 'photorealistic, 35mm film')?.medium, 'watercolor illustration');
  assert.equal(resolveStyleLock('photorealistic', 'watercolor illustration'), null);
});

test('photo wording is stripped but the picture content stays', () => {
  assert.equal(stripPhotoWording('Medium shot, 35mm lens, slight low angle'), 'Medium shot, slight low angle');
  assert.equal(stripPhotoWording('A photo of Ava Stone at the door.'), 'Ava Stone at the door.');
  assert.equal(stripPhotoWording('Photorealistic cinematic film still, subtle grain'), '');
  assert.equal(stripPhotoWording('clean white studio background, seamless backdrop'), 'clean white background, plain backdrop');
  // Names, framing and quoted lines must survive.
  assert.equal(stripPhotoWording('Alexa walks in, smiling'), 'Alexa walks in, smiling');
  assert.equal(stripPhotoWording("close shot on Dadi's hands, rice bowl"), "close shot on Dadi's hands, rice bowl");
  assert.equal(stripPhotoWording('Kanha says: "use the 50mm lens"'), 'Kanha says: "use the 50mm lens"');
});

test('a locked prompt opens and closes with the medium and carries no camera gear', () => {
  const out = adaptPromptForModel('gemini-flash', SHOT, { kind: 'image', aspectRatio: '16:9', styleLock: LOCK });
  assert.match(out, /^Art style: Classical Indian miniature painting\./);
  assert.match(out, /rendered in the Classical Indian miniature painting style, never photorealistic\.$/);
  assert.match(out, /Dadi lights the lamp/);
  assert.match(out, /Medium shot/);
  assert.doesNotMatch(out, /85mm|lens|bokeh|depth of field|ARRI|film still|grain/i);
  assert.doesNotMatch(out.replace(/never photorealistic\.$/, ''), /photoreal/i);
});

test('imagen is not told "A photo of" for a locked style, and still is without one', () => {
  const locked = adaptPromptForModel('imagen', SHOT, { kind: 'image', aspectRatio: '16:9', styleLock: LOCK });
  assert.doesNotMatch(locked, /A photo of/);
  const plain = adaptPromptForModel('imagen', 'Ava Stone checks the monitors. Cinematic.', { kind: 'image', aspectRatio: '16:9' });
  assert.match(plain, /^A photo of/);
});

test('adapting an already adapted prompt does not stack the lock sentences', () => {
  const ctx = { kind: 'image' as const, aspectRatio: '16:9', styleLock: LOCK, styleAnchor: true, negatives: ['gore'] };
  for (const model of ['gemini-flash', 'seedream-v5-pro-fal-edit', 'gpt-image-2-fal']) {
    const once = adaptPromptForModel(model, SHOT, ctx);
    const twice = adaptPromptForModel(model, once, ctx);
    assert.equal(twice, once, model);
    assert.equal(once.split('Art style:').length - 1, 1, model);
    assert.equal(once.split("project's style frame").length - 1, 1, model);
  }
});

test('lock sentences from an earlier style are dropped when the project is no longer locked', () => {
  const locked = adaptPromptForModel('gemini-flash', SHOT, { kind: 'image', aspectRatio: '16:9', styleLock: LOCK, styleAnchor: true });
  const unlocked = adaptPromptForModel('gemini-flash', locked, { kind: 'image', aspectRatio: '16:9' });
  assert.doesNotMatch(unlocked, /Art style:|Keep the whole image in this art style|style frame/);
});

test('midjourney gets the medium first and photo terms as --no; flux gets no negative wording', () => {
  const mj = adaptPromptForModel('midjourney', SHOT, { kind: 'image', aspectRatio: '16:9', styleLock: LOCK });
  assert.match(mj, /^Classical Indian miniature painting, /);
  assert.match(mj, /--no photo, photorealistic$/);
  const flux = adaptPromptForModel('flux', SHOT, { kind: 'image', aspectRatio: '16:9', styleLock: LOCK });
  assert.doesNotMatch(flux, /photoreal/i);
});

// Plan 52 (P0-1): video prompts used to be left alone, and a cartoon project was filmed as photoreal. They are now locked too.
test('video prompts are locked to the medium; without a lock they are left alone', () => {
  const prompt = 'Ava runs down the corridor. 35mm lens. Cinematic.';
  const locked = adaptPromptForModel('kling-v3-pro-t2v-fal', prompt, { kind: 'video', styleLock: LOCK });
  assert.ok(locked.startsWith('Art style: Classical Indian miniature painting.'), locked);
  assert.ok(locked.endsWith('rendered in the Classical Indian miniature painting style.'), locked);
  assert.match(locked, /Ava runs down the corridor\./);
  assert.doesNotMatch(locked, /35mm|lens|cinematic|photoreal/i);
  const plain = adaptPromptForModel('kling-v3-pro-t2v-fal', prompt, { kind: 'video' });
  assert.equal(adaptPromptForModel('kling-v3-pro-t2v-fal', prompt, { kind: 'video', styleLock: null }), plain);
  assert.match(plain, /35mm lens/);
});

test('writer guides stop asking for a photograph when the style is locked', () => {
  for (const model of ['gemini-flash', 'imagen', 'gpt-image-2-fal']) {
    const guide = promptStyleGuide(model, 'image', LOCK);
    assert.doesNotMatch(guide.split('Do not use photography terms')[0], /photograph|A photo of|photographer|aperture/, model);
    assert.match(guide, /Classical Indian miniature painting/, model);
  }
  assert.match(promptStyleGuide('gemini-flash', 'image'), /finished photograph/);
  // The motion writer is told the medium too (plan 52); without a lock its guide is unchanged.
  const videoGuide = promptStyleGuide('veo-3.1-generate-preview', 'video');
  assert.equal(promptStyleGuide('veo-3.1-generate-preview', 'video', LOCK), `${videoGuide} ${styleLockWriterNote(LOCK!)}`);
  assert.equal(promptStyleGuide('veo-3.1-generate-preview', 'video', null), videoGuide);
});

test('art direction notes split into direction and things to keep out', () => {
  const notes = 'Miniature-painting look throughout. Saffron, deep blue and gold. Never shown: gore, deities in modern dress, text inside the image, anyone weak or ill from fasting.';
  assert.deepEqual(splitLookNotes(notes), {
    direction: ['Miniature-painting look throughout', 'Saffron, deep blue and gold'],
    never: ['gore', 'deities in modern dress', 'text inside the image', 'anyone weak or ill from fasting'],
  });
  assert.deepEqual(splitLookNotes('Noir palette.\nNo modern clothing').never, ['modern clothing']);
});

test('the world look joins selected presets and notes, and survives a malformed world', () => {
  const presets = [{ id: 'watercolor', prompt: 'watercolor illustration, soft washes' }, { id: 'noir', prompt: 'high contrast noir' }];
  const look = buildWorldLook({ lookStyleIds: ['watercolor', 'missing'], lookNotes: 'Muted greens. Avoid: neon signs' }, presets);
  assert.equal(look.style, 'watercolor illustration, soft washes, Muted greens');
  assert.deepEqual(look.never, ['neon signs']);
  assert.deepEqual(buildWorldLook('legacy string', presets), { style: '', never: [] });
  assert.deepEqual(buildWorldLook(undefined, presets), { style: '', never: [] });
});

test('a selected custom look adds its prompt in order and its avoid list; an unselected one adds nothing', () => {
  const presets = [{ id: 'noir', prompt: 'high contrast noir' }];
  const world = {
    lookStyleIds: ['custom:dust', 'noir'],
    lookNotes: 'Avoid: neon signs',
    customLooks: [
      { id: 'custom:dust', label: 'Dust and brass', prompt: 'sun-bleached dust, tarnished brass.', avoid: 'chrome, neon signs' },
      { id: 'custom:unused', label: 'Unused', prompt: 'pastel candy colours', avoid: 'shadows' },
      'broken',
    ],
  };
  const look = buildWorldLook(world, presets);
  assert.equal(look.style, 'sun-bleached dust, tarnished brass, high contrast noir');
  assert.deepEqual(look.never, ['chrome', 'neon signs']);
});

test('the "never shown" list reaches the prompt as negatives', () => {
  const out = adaptPromptForModel('gemini-flash', SHOT, { kind: 'image', aspectRatio: '16:9', styleLock: LOCK, negatives: ['gore', 'text inside the image'] });
  assert.match(out, /Avoid: gore, text inside the image\./);
});

test('a style part that is already said is not repeated', () => {
  assert.equal(joinStyleParts('watercolor illustration, soft washes', 'Watercolor illustration', 'muted greens'), 'watercolor illustration, soft washes, muted greens');
});

test('a built-in look with an avoid list keeps those things out too', () => {
  const presets = [{ id: 'user-dust', prompt: 'sun-bleached dust', avoid: 'chrome; neon signs' }, { id: 'noir', prompt: 'high contrast noir' }];
  const look = buildWorldLook({ lookStyleIds: ['user-dust', 'noir'] }, presets);
  assert.equal(look.style, 'sun-bleached dust, high contrast noir');
  assert.deepEqual(look.never, ['chrome', 'neon signs']);
});

test('the universe rules and technology level feed the never-show list', () => {
  const rules = 'No specific remedy, dose, diagnostic method, or named health condition is ever shown or spoken. Herbs, when shown, are generic and unlabeled. The texts are shown as generic bound pages, never as a claimed reproduction of one manuscript.';
  assert.deepEqual(worldExclusions(rules, 'Pre-modern domestic life; no modern packaging, branding, or clinical settings.'),
    ['specific remedy', 'dose', 'diagnostic method', 'named health condition', 'modern packaging', 'branding', 'clinical settings']);
  assert.deepEqual(buildWorldLook({ rules: 'No gore.' }, []).never, ['gore']);
  assert.deepEqual(worldExclusions('A calm world.'), []);
});

test('short genre, tone and era labels join the world look; long descriptions stay out', () => {
  const look = buildWorldLook({ genre: 'Documentary explainer', tone: 'Calm, grounded, clear', era: 'Contemporary frame, drawing on texts composed well over a thousand years ago' }, []);
  assert.equal(look.style, 'Documentary explainer, Calm, grounded, clear');
  assert.equal(buildWorldLook({ era: 'Late Victorian' }, []).style, 'Late Victorian');
});

test('look ids the editor cannot find are reported once, in order, and known or own looks are not', () => {
  const known = ['watercolor', 'ink-wash', 'custom:abc'];
  assert.deepEqual(unknownLookIds(['watercolor', 'gentle-pastoral-anime', 'custom:abc', 'gentle-pastoral-anime', 'future-look'], known), ['gentle-pastoral-anime', 'future-look']);
  assert.deepEqual(unknownLookIds(['ink-wash'], new Set(known)), []);
  assert.deepEqual(unknownLookIds(undefined, known), []);
  assert.deepEqual(unknownLookIds(['', '  ', 5, null, 'x'], known), ['x']);
});

test('story blend joins the world look, and a long list of short chips keeps the chips that fit', () => {
  assert.equal(buildWorldLook({ genre: 'Noir crime', subGenre: 'Heist, Betrayal', tone: 'Gritty' }, []).style, 'Noir crime, Heist, Betrayal, Gritty');
  const long = 'Melancholic, Hopeful, Bittersweet, Haunted, Tender, Wistful, Bleak, Uplifting, Nostalgic';
  assert.ok(long.length > 60);
  assert.equal(fitSettingLabel(long), 'Melancholic, Hopeful, Bittersweet, Haunted, Tender, Wistful');
  assert.ok(fitSettingLabel(long).length <= 60);
  assert.equal(buildWorldLook({ tone: long }, []).style, 'Melancholic, Hopeful, Bittersweet, Haunted, Tender, Wistful');
  // A sentence is still a description and stays out, even with commas in it.
  assert.equal(fitSettingLabel('Fifth age after the eclipse war, when the sun came back and nobody was glad'), '');
  assert.equal(fitSettingLabel('A single very long phrase without any comma that goes on well past the limit of sixty'), '');
  assert.equal(fitSettingLabel(' Late Victorian. '), 'Late Victorian');
});

test('palette, lighting and composition notes on the Moodboard feed the look', () => {
  const look = moodboardLook({ items: [
    { kind: 'note', categoryId: 'color_palette', text: 'Muted sage, ochre, terracotta' },
    { kind: 'note', categoryId: 'lighting', text: 'Soft natural daylight; no hard flash, no neon' },
    { kind: 'note', categoryId: 'composition', text: 'Calm, centred, uncluttered frames' },
    { kind: 'note', categoryId: 'music', text: 'Strings' },
    { kind: 'image', categoryId: 'lighting', text: 'ignored' },
  ] });
  assert.deepEqual(look.direction, ['Muted sage, ochre, terracotta', 'Soft natural daylight', 'Calm, centred, uncluttered frames']);
  assert.deepEqual(look.never, ['hard flash', 'neon']);
  assert.deepEqual(moodboardLook(undefined), { direction: [], never: [] });
});

test('a picture of one character or object takes the palette notes only, not the scene notes', () => {
  const board = { items: [
    { kind: 'note', categoryId: 'color_palette', text: 'Butter yellow, sky blue, peach' },
    { kind: 'note', categoryId: 'lighting', text: 'Soft low morning sun through dusty tower windows' },
    { kind: 'note', categoryId: 'composition', text: 'Friendly eye-level framing; close cosy details in the bell room' },
  ] };
  assert.deepEqual(moodboardLook(board, MOODBOARD_LOOK_ONLY_CATEGORIES).direction, ['Butter yellow, sky blue, peach']);
  assert.equal(moodboardLook(board).direction.length, 4);
});

test('a rule about the film is not a thing to leave out of a picture (the pigeons in the bell room)', () => {
  assert.equal(isPictureTerm('shot shows danger to the birds'), false);
  assert.equal(isPictureTerm('beeping between words'), false);
  assert.equal(isPictureTerm('background music'), false);
  assert.equal(isPictureTerm('dark shadows'), true);
  assert.equal(isPictureTerm('violence'), true);
  assert.equal(isPictureTerm('film grain'), true);
  assert.equal(isPictureTerm('violent scenes'), true);
});

test('never-show lists drop film rules and keep the picture terms', () => {
  const notes = 'Soft light. Avoid: dark shadows, violence, text in the picture except the title card, beeping between words, shot shows danger to the birds.';
  assert.deepEqual(splitLookNotes(notes).never, ['dark shadows', 'violence', 'text in the picture']);
  assert.deepEqual(worldExclusions('No shot shows danger to the birds. No modern packaging, branding.'), ['modern packaging', 'branding']);
});

test('the style lock names the look without the word "family" (it drew a family into an empty room)', () => {
  const lock = { medium: 'polished 3D family animation' };
  assert.equal(styleLockLead(lock), 'Art style: polished 3D animation.');
  assert.ok(!/family/i.test(styleLockTrail(lock)));
});

test('the Claymation look says plasticine, thumbprints and a matte clay finish, because the short wording drew shiny metal props (APP-050)', () => {
  // The style data imports pictures that only the bundler loads, so the entry is read from the file text.
  const source = readFileSync(new URL('../data/styleData.ts', import.meta.url), 'utf8');
  const entry = /id: 'claymation',\s*label: 'Claymation',\s*prompt: '([^']+)'/.exec(source);
  assert.ok(entry, 'the look exists');
  const prompt = entry[1];
  for (const word of ['plasticine', 'thumbprints', 'matte clay finish', 'Aardman']) assert.ok(prompt.includes(word), word);
  assert.match(prompt, /everything is modelled from soft coloured plasticine/);
  // It is not a photo-or-painting lock either way, as before: the medium lock does not change.
  assert.equal(resolveStyleLock(prompt), null);
});
