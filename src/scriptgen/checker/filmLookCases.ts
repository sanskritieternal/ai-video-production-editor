// Film look cases for the equality of the two checkers (APP-239). Each case changes the Juno fixture: a text for the optional "9a. Film look"
// block, an optional text for the first block of section 9, and a value for the filmLookOverride line of the first shot. The same list
// is run through tools/check_project.py (frozen/filmlook.json, made by filmLookFreeze.mts) and through the TypeScript checker.
export type FilmLookCase = {
  id: string;
  /** Lines of the 9a block; undefined leaves the block out. */
  block?: string;
  /** Lines of the first block of section 9 (the fixture has styleReferences, styleWeight and midjourneyParams). */
  first?: string;
  /** Text of the optional heading of the block; defaults to "### 9a. Film look (optional)". */
  heading?: string;
  /** Value of the first shot's filmLookOverride line; undefined writes no such line. */
  shot?: string;
};

const FULL = 'filmLook: Amber\nfilmLookSecondary:\nfilmLookSecondaryShare:\nfilmLookLayers: Mist; Light Leak\nfilmLookIntensity: 60\nfilmLookLocked: no\nfilmLookSceneAdapt: no';
const keys = (over: Record<string, string>) => {
  const base: Record<string, string> = { filmLook: '', filmLookSecondary: '', filmLookSecondaryShare: '', filmLookLayers: '', filmLookIntensity: '', filmLookLocked: '', filmLookSceneAdapt: '' };
  return Object.entries({ ...base, ...over }).map(([k, v]) => (v ? `${k}: ${v}` : `${k}:`)).join('\n');
};

export const FILM_LOOK_CASES: FilmLookCase[] = [
  { id: 'none-at-all' },
  { id: 'valid-full', block: FULL },
  { id: 'valid-by-id', block: keys({ filmLook: 'amber', filmLookLayers: 'mist; light-leak', filmLookIntensity: '45' }) },
  { id: 'valid-names-any-case', block: keys({ filmLook: 'neutral clean', filmLookSecondary: 'NOIR', filmLookSecondaryShare: '30', filmLookLayers: 'Fine Grain Cinema, Halation' }) },
  { id: 'blank-block', block: keys({}) },
  { id: 'placeholders', block: keys({ filmLook: 'none', filmLookLayers: 'n/a', filmLookIntensity: '-', filmLookLocked: 'nil', filmLookSceneAdapt: 'null' }) },
  { id: 'unknown-primary', block: keys({ filmLook: 'Sunset Dream' }) },
  { id: 'layer-given-as-primary', block: keys({ filmLook: 'Mist' }) },
  { id: 'unknown-secondary', block: keys({ filmLook: 'Amber', filmLookSecondary: 'Nope' }) },
  { id: 'secondary-without-primary', block: keys({ filmLookSecondary: 'Noir' }) },
  { id: 'secondary-with-unknown-primary', block: keys({ filmLook: 'Nope', filmLookSecondary: 'Noir', filmLookSecondaryShare: '30' }) },
  { id: 'share-without-secondary', block: keys({ filmLook: 'Amber', filmLookSecondaryShare: '30' }) },
  { id: 'share-too-low', block: keys({ filmLook: 'Amber', filmLookSecondary: 'Noir', filmLookSecondaryShare: '5' }) },
  { id: 'share-too-high', block: keys({ filmLook: 'Amber', filmLookSecondary: 'Noir', filmLookSecondaryShare: '60' }) },
  { id: 'share-not-a-number', block: keys({ filmLook: 'Amber', filmLookSecondary: 'Noir', filmLookSecondaryShare: 'a third' }) },
  { id: 'share-edges', block: keys({ filmLook: 'Amber', filmLookSecondary: 'Noir', filmLookSecondaryShare: '10' }) },
  { id: 'layers-unknown-and-complete', block: keys({ filmLook: 'Amber', filmLookLayers: 'Mist; Not A Layer; Amber; ; Light Leak' }) },
  { id: 'layers-commas', block: keys({ filmLook: 'Amber', filmLookLayers: 'Mist, Light Leak, Bogus' }) },
  { id: 'intensity-too-high', block: keys({ filmLook: 'Amber', filmLookIntensity: '150' }) },
  { id: 'intensity-negative', block: keys({ filmLook: 'Amber', filmLookIntensity: '-5' }) },
  { id: 'intensity-words', block: keys({ filmLook: 'Amber', filmLookIntensity: 'strong' }) },
  { id: 'intensity-percent', block: keys({ filmLook: 'Amber', filmLookIntensity: '60%' }) },
  { id: 'intensity-forms-js-reads', block: keys({ filmLook: 'Amber', filmLookIntensity: '1e2' }) },
  { id: 'intensity-hex', block: keys({ filmLook: 'Amber', filmLookIntensity: '0x10' }) },
  { id: 'intensity-decimal', block: keys({ filmLook: 'Amber', filmLookIntensity: '.5' }) },
  { id: 'intensity-underscore', block: keys({ filmLook: 'Amber', filmLookIntensity: '1_0' }) },
  { id: 'locked-forms', block: keys({ filmLook: 'Amber', filmLookLocked: 'Yes', filmLookSceneAdapt: 'TRUE' }) },
  { id: 'locked-numbers', block: keys({ filmLook: 'Amber', filmLookLocked: '1', filmLookSceneAdapt: '0' }) },
  { id: 'locked-maybe', block: keys({ filmLook: 'Amber', filmLookLocked: 'maybe', filmLookSceneAdapt: 'sometimes' }) },
  { id: 'only-layers', block: keys({ filmLookLayers: 'Mist' }) },
  { id: 'only-intensity', block: keys({ filmLookIntensity: '80' }) },
  { id: 'all-wrong', block: keys({ filmLook: 'x', filmLookSecondary: 'y', filmLookSecondaryShare: 'z', filmLookLayers: 'w', filmLookIntensity: 'v', filmLookLocked: 'u', filmLookSceneAdapt: 't' }) },
  { id: 'keys-in-first-block', first: 'styleReferences:\nstyleWeight:\nmidjourneyParams:\nfilmLook: Amber\nfilmLookIntensity: 200' },
  { id: 'later-block-wins', first: 'styleReferences:\nstyleWeight:\nmidjourneyParams:\nfilmLook: Amber\nfilmLookIntensity: 80', block: keys({ filmLook: 'Noir' }) },
  { id: 'later-block-blank-keeps-first', first: 'styleReferences:\nstyleWeight:\nmidjourneyParams:\nfilmLook: Nope', block: keys({}) },
  { id: 'other-heading', heading: '### Film look', block: FULL },
  { id: 'shot-off', block: FULL, shot: 'off | flashback' },
  { id: 'shot-strength', block: FULL, shot: 'strength 90 | night' },
  { id: 'shot-strength-bare', shot: 'strength 90' },
  { id: 'shot-strength-colon', shot: 'strength: 40 | dusk' },
  { id: 'shot-strength-big', shot: 'strength 999 | x' },
  { id: 'shot-strength-four-digits', shot: 'strength 1000' },
  { id: 'shot-off-upper', shot: 'OFF | Flashback' },
  { id: 'shot-project', shot: 'project' },
  { id: 'shot-follow-project', shot: 'follow project' },
  { id: 'shot-placeholder', shot: 'none' },
  { id: 'shot-blank', shot: '' },
  { id: 'shot-not-understood', shot: 'maybe' },
  { id: 'shot-half-form', shot: 'strength' },
  { id: 'shot-words-after-bar-only', shot: '| flashback' },
  { id: 'shot-spaced', shot: '  off   |   spaced  reason ' },
];

/** The Juno files with a case applied. */
export const applyFilmLookCase = (files: Record<string, string>, c: FilmLookCase): Record<string, string> => {
  const out = { ...files };
  const firstOld = 'styleReferences:\nstyleWeight:\nmidjourneyParams:';
  let bible = out['3_Production_Bible.md'].replace(/\r\n?/g, '\n');
  if (!bible.includes(firstOld)) throw new Error('the fixture section 9 changed');
  if (c.first !== undefined) bible = bible.replace(firstOld, c.first);
  if (c.block !== undefined) bible = bible.replace('\n## 10. Director / Creative DNA', `\n${c.heading ?? '### 9a. Film look (optional)'}\n\n\`\`\`\n${c.block}\n\`\`\`\n\n## 10. Director / Creative DNA`);
  out['3_Production_Bible.md'] = bible;
  if (c.shot !== undefined) {
    const shots = out['5_Shots.md'].replace(/\r\n?/g, '\n');
    const marker = 'cameraMovementPreset: dolly-in\n';
    if (!shots.includes(marker)) throw new Error('the fixture shot changed');
    out['5_Shots.md'] = shots.replace(marker, `${marker}filmLookOverride: ${c.shot}\n`);
  }
  return out;
};
