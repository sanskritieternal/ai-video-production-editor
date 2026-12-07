import test from 'node:test';
import assert from 'node:assert/strict';
import { FILM_LOOK_BY_ID, FILM_LOOK_CLASHES, FILM_LOOK_TYPES, FILM_LOOKS, filmLooksOfType } from '../data/filmLookData.ts';
import {
  buildFilmLookPrompt, chooseFilmLook, chooseSecondaryFilmLook, clearFilmLook, describeFilmLook, filmLookBand, filmLookIntensity,
  filmLookLockStatus, filmLookWarnings, isFilmLookEmpty, normalizeFilmLook, refreshLockedFilmLook, setFilmLookIntensity, setFilmLookLocked, setFilmLookSecondaryShare,
} from './filmLook.ts';

test('the library has 79 entries in six types with unique ids and the planned counts', () => {
  assert.equal(FILM_LOOKS.length, 79);
  assert.equal(new Set(FILM_LOOKS.map((look) => look.id)).size, 79);
  assert.equal(new Set(FILM_LOOKS.map((look) => look.label)).size, 79);
  assert.deepEqual(FILM_LOOK_TYPES.map((type) => type.id), ['complete', 'palette', 'atmosphere', 'film', 'tonal', 'optical']);
  assert.deepEqual(FILM_LOOK_TYPES.map((type) => filmLooksOfType(type.id).length), [30, 12, 6, 18, 5, 8]);
  for (const look of FILM_LOOKS) {
    assert.match(look.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, look.id);
    assert.ok(look.prompt.length > 25 && look.prompt.length < 300, `${look.id} prompt length`);
    assert.ok(look.avoid.length > 5, `${look.id} has an avoid list`);
    assert.ok(look.tint.every((colour) => /^#[0-9a-f]{6}$/i.test(colour)), `${look.id} tint`);
  }
});

test('a picture prompt never carries a trademark: stock and process names are labels only', () => {
  const trademarks = /\b(portra|ektar|ektachrome|fuji|fujifilm|cinestill|technicolor|kodak|polaroid|imax|vistavision)\b/i;
  for (const look of FILM_LOOKS) {
    assert.ok(!trademarks.test(look.prompt), `${look.id} prompt names a brand`);
    assert.ok(!trademarks.test(look.avoid), `${look.id} avoid list names a brand`);
  }
  // The "-inspired" names exist as labels, so they stay findable.
  for (const label of ['Portra-inspired', 'Ektar-inspired', 'Ektachrome-inspired', 'Fuji-inspired', 'CineStill-inspired Night', 'Technicolor-inspired']) {
    assert.ok(FILM_LOOKS.some((look) => look.label === label), label);
  }
  assert.ok(!trademarks.test(buildFilmLookPrompt({ primaryId: 'natural', layerIds: ['film-portra-inspired'], intensity: 70 })));
});

test('the clash table names real entries', () => {
  for (const clash of FILM_LOOK_CLASHES) {
    assert.ok(FILM_LOOK_BY_ID.has(clash.a), clash.a);
    assert.ok(FILM_LOOK_BY_ID.has(clash.b), clash.b);
    assert.ok(clash.why.length > 10);
  }
});

test('the strength bands follow the spec and default to balanced', () => {
  assert.equal(filmLookIntensity(undefined), 50);
  assert.equal(filmLookIntensity({ intensity: 130 }), 100);
  assert.equal(filmLookIntensity({ intensity: -5 }), 0);
  assert.equal(filmLookIntensity({ intensity: Number.NaN }), 50);
  assert.deepEqual([0, 1, 20, 21, 40, 41, 60, 61, 80, 81, 100].map((value) => filmLookBand(value).label),
    ['Off', 'Subtle', 'Subtle', 'Light', 'Light', 'Balanced', 'Balanced', 'Strong', 'Strong', 'Extreme', 'Extreme']);
});

test('nothing selected, or strength 0, adds nothing to a prompt', () => {
  assert.equal(buildFilmLookPrompt(undefined), '');
  assert.equal(buildFilmLookPrompt({}), '');
  assert.equal(buildFilmLookPrompt({ primaryId: 'amber', intensity: 0 }), '');
  assert.equal(isFilmLookEmpty({ primaryId: 'amber', intensity: 0 }), true);
  assert.equal(buildFilmLookPrompt({ primaryId: 'not-a-look' }), '');
});

test('the prompt carries the primary at its strength, a lighter secondary, the layers, the stability rule and one avoid list', () => {
  const prompt = buildFilmLookPrompt({ primaryId: 'amber', secondaryId: 'palette-emerald' as any, layerIds: ['atmosphere-mist', 'film-fine-grain'], intensity: 70 });
  // A palette is not a complete look, so it cannot be the secondary.
  assert.ok(!prompt.includes('lighter secondary'));
  const full = buildFilmLookPrompt({ primaryId: 'amber', secondaryId: 'forest-cinema', layerIds: ['atmosphere-mist', 'film-fine-grain'], intensity: 70 });
  assert.match(full, /^film look, a strong, dominant warm amber cinematic look/);
  assert.match(full, /with a lighter secondary touch of forest cinema look/);
  assert.match(full, /light mist in the air/);
  assert.match(full, /fine film grain/);
  assert.match(full, /stable and without flicker, scene facts, subjects, period and action unchanged/);
  assert.equal((full.match(/avoid /g) || []).length, 1);
  const subtle = buildFilmLookPrompt({ primaryId: 'amber', intensity: 10 });
  assert.match(subtle, /^film look, a subtle hint of warm amber/);
  assert.match(buildFilmLookPrompt({ primaryId: 'amber' }), /^film look, a clearly visible warm amber/);
  assert.match(buildFilmLookPrompt({ primaryId: 'amber', intensity: 95 }), /highly stylised, extreme/);
});

test('an avoid word listed by two looks appears once', () => {
  const prompt = buildFilmLookPrompt({ primaryId: 'amber', layerIds: ['palette-gold'] });
  const avoid = prompt.slice(prompt.indexOf('avoid ') + 6).split(', ');
  assert.equal(new Set(avoid).size, avoid.length);
});

test('layers keep one per type, unknown and misplaced ids are dropped, and a secondary needs a primary', () => {
  const clean = normalizeFilmLook({ primaryId: 'amber', secondaryId: 'amber', layerIds: ['film-fine-grain', 'film-heavy-grain', 'nope', 'natural', 'atmosphere-rain'], intensity: 55 });
  assert.deepEqual(clean, { primaryId: 'amber', layerIds: ['film-fine-grain', 'atmosphere-rain'], intensity: 55 });
  assert.deepEqual(normalizeFilmLook({ secondaryId: 'natural' }), { intensity: 50 });
  const lockedClean = normalizeFilmLook({ primaryId: 'amber', secondaryId: 'natural', locked: true });
  const { lockedPrompt: frozenText, ...lockedRest } = lockedClean;
  assert.deepEqual(lockedRest, { primaryId: 'amber', secondaryId: 'natural', intensity: 50, locked: true });
  assert.match(frozenText || '', /warm amber/);
});

test('choosing a tile: a complete look becomes the primary, another type replaces its layer, a second click clears it', () => {
  let settings = chooseFilmLook(undefined, 'amber').settings;
  assert.equal(settings.primaryId, 'amber');
  settings = chooseFilmLook(settings, 'charcoal').settings;
  assert.equal(settings.primaryId, 'charcoal');
  settings = chooseSecondaryFilmLook(settings, 'amber').settings;
  assert.equal(settings.secondaryId, 'amber');
  // Making the secondary the primary swaps it out of the secondary slot.
  settings = chooseFilmLook(settings, 'amber').settings;
  assert.deepEqual([settings.primaryId, settings.secondaryId], ['amber', undefined]);
  settings = chooseFilmLook(settings, 'film-fine-grain').settings;
  settings = chooseFilmLook(settings, 'film-heavy-grain').settings;
  assert.deepEqual(settings.layerIds, ['film-heavy-grain']);
  settings = chooseFilmLook(settings, 'film-heavy-grain').settings;
  assert.equal(settings.layerIds, undefined);
  settings = chooseFilmLook(settings, 'amber').settings;
  assert.equal(settings.primaryId, undefined);
  assert.equal(chooseFilmLook(settings, 'not-a-look').changed, false);
  // A secondary needs a primary and cannot be a non-complete look.
  assert.equal(chooseSecondaryFilmLook({}, 'amber').changed, false);
  assert.equal(chooseSecondaryFilmLook({ primaryId: 'amber' }, 'palette-ice').changed, false);
  assert.equal(chooseSecondaryFilmLook({ primaryId: 'amber', secondaryId: 'natural' }, null).settings.secondaryId, undefined);
});

test('the lock freezes the film look only: nothing can be chosen, changed or cleared until it is unlocked', () => {
  const locked = setFilmLookLocked({ primaryId: 'amber', layerIds: ['atmosphere-mist'], intensity: 60 }, true);
  assert.equal(locked.locked, true);
  assert.deepEqual(chooseFilmLook(locked, 'charcoal'), { settings: locked, changed: false });
  assert.deepEqual(chooseSecondaryFilmLook(locked, 'natural'), { settings: locked, changed: false });
  assert.deepEqual(setFilmLookIntensity(locked, 90), locked);
  assert.deepEqual(clearFilmLook(locked), locked);
  // The locked look still goes into every prompt.
  assert.match(buildFilmLookPrompt(locked), /warm amber/);
  const open = setFilmLookLocked(locked, false);
  assert.equal(open.locked, undefined);
  assert.equal(chooseFilmLook(open, 'charcoal').settings.primaryId, 'charcoal');
  assert.deepEqual(clearFilmLook(open), { intensity: 50 });
});

test('warnings are advisory: known clashes, extreme strength, and film effects on a non-photographic art style', () => {
  assert.deepEqual(filmLookWarnings({ primaryId: 'amber', intensity: 50 }), []);
  const clash = filmLookWarnings({ primaryId: 'amber', layerIds: ['palette-ice'] });
  assert.equal(clash.length, 1);
  assert.match(clash[0], /Ice with Amber|Amber with Ice/);
  assert.match(filmLookWarnings({ primaryId: 'natural', intensity: 90 }).join(' '), /Extreme strength/);
  assert.match(filmLookWarnings({ primaryId: 'natural', layerIds: ['film-super-8'] }, { artStyleIsNotPhotographic: true }).join(' '), /photographic/);
  assert.deepEqual(filmLookWarnings({ primaryId: 'natural', layerIds: ['atmosphere-mist'] }, { artStyleIsNotPhotographic: true }), []);
  // A clash is still allowed: the prompt is built either way.
  assert.ok(buildFilmLookPrompt({ primaryId: 'amber', layerIds: ['palette-ice'] }).length > 50);
});

test('a short description for summaries', () => {
  assert.equal(describeFilmLook(undefined), 'No film look');
  assert.equal(describeFilmLook({ primaryId: 'amber', intensity: 0 }), 'Film look off');
  assert.equal(describeFilmLook({ primaryId: 'amber', layerIds: ['atmosphere-mist'], intensity: 70, locked: true }), 'Amber + Mist (Strong, locked)');
});

test('the film look is added to the project style and to the reference-picture style, between the art style and the world look', async () => {
  const { readFileSync } = await import('node:fs');
  const hub = readFileSync(new URL('../workspaces/ProjectHubWorkspace.tsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(hub, /const filmLookPrompt = useMemo\(\(\) => buildFilmLookPrompt\(storyBible\.filmLook\), \[storyBible\.filmLook\]\);/);
  assert.match(hub, /const projectStyle = joinStyleParts\(buildStylePrompt\(visualStyle\), filmLookPrompt, worldLook\.style\);/);
  assert.match(hub, /const style = joinStyleParts\(buildStylePrompt\(visualStyle\), filmLookPrompt, lookOnly\.length/);
  // The Script step was moved to its own file (audit L-19).
  const scriptPhase = readFileSync(new URL('../workspaces/project-hub/ScriptPhase.tsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(scriptPhase, /<FilmLookPanel[\s\S]*onChange=\{\(next\) => updateBible\(\{ filmLook: next \}\)\}/);
  const types = readFileSync(new URL('../types.ts', import.meta.url), 'utf8');
  assert.match(types, /filmLook\?: import\('\.\/services\/filmLook'\)\.FilmLookSettings;/);
});

test('optical effects stack up to three, the other types keep one, and a fourth optical effect replaces the oldest (APP-206)', () => {
  const clean = normalizeFilmLook({ primaryId: 'amber', layerIds: ['optical-bloom', 'optical-halation', 'optical-vignette', 'optical-bokeh', 'film-fine-grain', 'film-heavy-grain'], intensity: 50 });
  assert.deepEqual(clean.layerIds, ['optical-bloom', 'optical-halation', 'optical-vignette', 'film-fine-grain']);
  let settings = chooseFilmLook({ primaryId: 'amber' }, 'optical-bloom').settings;
  settings = chooseFilmLook(settings, 'optical-halation').settings;
  settings = chooseFilmLook(settings, 'optical-vignette').settings;
  assert.deepEqual(settings.layerIds, ['optical-bloom', 'optical-halation', 'optical-vignette']);
  settings = chooseFilmLook(settings, 'optical-bokeh').settings;
  assert.deepEqual(settings.layerIds, ['optical-halation', 'optical-vignette', 'optical-bokeh']);
  settings = chooseFilmLook(settings, 'optical-vignette').settings;
  assert.deepEqual(settings.layerIds, ['optical-halation', 'optical-bokeh']);
  // Another type is still replaced, not stacked.
  settings = chooseFilmLook(chooseFilmLook(settings, 'film-fine-grain').settings, 'film-heavy-grain').settings;
  assert.deepEqual(settings.layerIds, ['optical-halation', 'optical-bokeh', 'film-heavy-grain']);
  const prompt = buildFilmLookPrompt({ primaryId: 'amber', layerIds: ['optical-bloom', 'optical-halation', 'optical-vignette'] });
  assert.match(prompt, /bloom/);
  assert.match(prompt, /halation/);
  assert.match(prompt, /vignette/);
});

test('a locked film look keeps its text when the library changes, says so, and can be refreshed (APP-206)', () => {
  const locked = setFilmLookLocked({ primaryId: 'amber', layerIds: ['atmosphere-mist'], intensity: 60 }, true);
  assert.ok(locked.lockedPrompt && /warm amber/.test(locked.lockedPrompt));
  assert.equal(filmLookLockStatus(locked), 'current');
  assert.equal(filmLookLockStatus({ primaryId: 'amber' }), 'none');
  const entry = FILM_LOOK_BY_ID.get('amber') as { prompt: string };
  const original = entry.prompt;
  try {
    entry.prompt = 'a completely different wording';
    assert.equal(buildFilmLookPrompt(locked), locked.lockedPrompt);
    assert.doesNotMatch(buildFilmLookPrompt(locked), /completely different/);
    assert.equal(filmLookLockStatus(locked), 'changed');
    // Unlocked projects follow the library, as before.
    assert.match(buildFilmLookPrompt(setFilmLookLocked(locked, false)), /completely different/);
    const refreshed = refreshLockedFilmLook(locked);
    assert.equal(refreshed.locked, true);
    assert.match(buildFilmLookPrompt(refreshed), /completely different/);
    assert.equal(filmLookLockStatus(refreshed), 'current');
  } finally {
    entry.prompt = original;
  }
});

test('a project locked before the text was stored gets it when it is read, and unlocking drops it (APP-206)', () => {
  const old = normalizeFilmLook({ primaryId: 'amber', intensity: 70, locked: true });
  assert.ok(old.lockedPrompt && old.lockedPrompt.length > 40);
  assert.equal(buildFilmLookPrompt({ primaryId: 'amber', intensity: 70, locked: true }), old.lockedPrompt);
  const open = setFilmLookLocked(old, false);
  assert.equal(open.locked, undefined);
  assert.equal(open.lockedPrompt, undefined);
  // A stored text that is not a string is ignored; an off look stores nothing.
  assert.ok(normalizeFilmLook({ primaryId: 'amber', locked: true, lockedPrompt: 5 as any }).lockedPrompt);
  assert.equal(normalizeFilmLook({ primaryId: 'amber', intensity: 0, locked: true }).lockedPrompt, undefined);
});

test('Light Leak keeps its gentle wording: with each picture alone in its project it shows at the default strength, and the "visible, one side edge" wording of 3.2.173 drew heavier leaks (APP-219)', () => {
  const leak = FILM_LOOK_BY_ID.get('optical-light-leak');
  assert.equal(leak?.prompt, 'soft warm light leaks washing over the frame edges, subtle analogue accident');
  assert.equal(leak?.avoid, 'covering the subject, strobing');
});

test('Bloom and Halation say what must be visible, because the gentle wording showed nothing in a real picture (APP-215)', () => {
  const bloom = FILM_LOOK_BY_ID.get('optical-bloom');
  const halation = FILM_LOOK_BY_ID.get('optical-halation');
  assert.match(bloom?.prompt || '', /visible/);
  assert.match(bloom?.prompt || '', /halo/);
  assert.match(halation?.prompt || '', /visible/);
  assert.match(halation?.prompt || '', /orange-red fringe/);
  // The avoid text keeps the effect local: no haze over the picture, no colour cast over everything.
  assert.match(bloom?.avoid || '', /overall haze/);
  assert.match(halation?.avoid || '', /whole picture/);
});

test('the secondary look can take a stated share of the blend, 10 to 50 percent (APP-150, part 3)', () => {
  const base = { primaryId: 'amber', secondaryId: 'noir', intensity: 60 };
  // Not set: the old wording, a lighter touch, unchanged.
  const light = buildFilmLookPrompt(base);
  assert.match(light, /with a lighter secondary touch of/);
  assert.equal(normalizeFilmLook(base).secondaryShare, undefined);
  // Set: both looks are named with their percent, and the lighter-touch wording is gone.
  const blend = buildFilmLookPrompt({ ...base, secondaryShare: 30 });
  assert.match(blend, /blend of 70 percent .*warm amber.* with 30 percent /);
  assert.doesNotMatch(blend, /lighter secondary touch/);
  // The share is rounded and limited; it needs a secondary; a bad value is dropped.
  assert.equal(normalizeFilmLook({ ...base, secondaryShare: 3 }).secondaryShare, 10);
  assert.equal(normalizeFilmLook({ ...base, secondaryShare: 99 }).secondaryShare, 50);
  assert.equal(normalizeFilmLook({ ...base, secondaryShare: 33.4 }).secondaryShare, 33);
  assert.equal(normalizeFilmLook({ ...base, secondaryShare: Number.NaN }).secondaryShare, undefined);
  assert.equal(normalizeFilmLook({ ...base, secondaryShare: 'x' as unknown as number }).secondaryShare, undefined);
  assert.equal(normalizeFilmLook({ primaryId: 'amber', secondaryShare: 30 }).secondaryShare, undefined);
  // Removing the secondary drops the share.
  assert.equal(normalizeFilmLook({ ...base, secondaryId: undefined, secondaryShare: 30 }).secondaryShare, undefined);
  // The setter: sets, clears with null, ignores a look with no secondary, and does not touch a locked look.
  assert.equal(setFilmLookSecondaryShare(base, 40).secondaryShare, 40);
  assert.equal(setFilmLookSecondaryShare({ ...base, secondaryShare: 40 }, null).secondaryShare, undefined);
  assert.equal(setFilmLookSecondaryShare({ primaryId: 'amber' }, 40).secondaryShare, undefined);
  const locked = setFilmLookLocked({ ...base, secondaryShare: 20 }, true);
  assert.equal(setFilmLookSecondaryShare(locked, 40).secondaryShare, 20);
  // A locked look keeps the text with the share it had.
  assert.match(buildFilmLookPrompt(locked), /blend of 80 percent/);
});
