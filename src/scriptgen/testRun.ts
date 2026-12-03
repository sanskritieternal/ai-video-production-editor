// A small finished-script run for the Script Generator tests: the brief, research and bible approved, a script of four scenes approved. Shared by the shot,
// extras and builder tests (shots.test.ts built it first).
import { approveBible, defaultBible, withBible } from './bible.ts';
import { approveBrief, createRun, type RunLibrary } from './brief.ts';
import { contextFromLibrary } from './checker/index.ts';
import { approveResearch, withResearch } from './research.ts';
import { approveScript, startScript, withScript } from './script.ts';
import { DEFAULT_FRAME_RULES, type Beat, type Niche, type Run, type Structure } from './types.ts';

export const stamp = { origin: 'import' as const, edited: false, createdAt: '', updatedAt: '' };
export const beat = (name: string, min: number, max: number, card: Beat['card'], chapters: Beat['chapters'] = '1'): Beat => ({ name, shareMin: min, shareMax: max, chapters, card, mustDo: `${name} must do` });
export const structure: Structure = { ...stamp, id: 'Story_Arc', name: 'Story arc', description: '', alsoSuggestedFor: [], beats: [
  beat('Hook', 4, 6, 'none'), beat('Promise', 6, 8, 'title'), beat('Rising story', 40, 50, 'banner', '1+'), beat('Close', 5, 7, 'end')] };
export const niche: Niche = { ...stamp, id: 'Sanatan', name: 'Sanatan', defaultStructureId: 'Story_Arc', sections: { useWhen: [], must: [], never: [], research: [], bible: [], scriptAndShots: ['Open on the question.'], disclaimers: [], stopAndAsk: [], checklist: [] } };
export const lib: RunLibrary = { niches: [niche], structures: [structure], styles: [], frameRules: DEFAULT_FRAME_RULES };
export const ctx = contextFromLibrary({ niches: [niche], structures: [structure], settings: { frameRules: DEFAULT_FRAME_RULES } });
export const SHEET = { backstory: 'b', characterGoals: 'g', characterArc: 'a', personalityNotes: 'p', voiceNotes: 'Girl, bright', speechStyle: 'bright, quick', gestureNotes: 'g', doDontRules: 'd', designNotes: 'd' };

/** A run with the script approved: 4 scenes (15 shots planned; the film has a title card, a banner and an end card). */
export const scriptedRun = (cardNarration = 'on'): Run => {
  let run = createRun('Why kites fly', 'Sanatan', 'step-by-step', lib);
  Object.assign(run.brief, { promise: 'p', audience: 'a', visualStyle: 'look', tone: 'warm', lengthSeconds: '120', productionFormat: 'short', aspectRatio: '9:16', narratorVoice: 'woman', cardNarration });
  run = approveBrief(run, lib);
  run = withResearch(run, { question: 'q', sources: [{ id: 'S1', url: 'https://en.wikipedia.org/wiki/Kite', title: 'Kite page', type: 'reference', why: 'w', tags: 'kite', checked: true }],
    facts: [{ id: 'F1', fact: 'The Sun enters Makara.', sources: ['S1'], confidence: 'medium', notes: '' }], disputed: [], doNotClaim: [], terms: [], show: [], openItems: [] });
  run = approveResearch(run);
  const bible = defaultBible(run);
  bible.places = [{ id: 'ENV-ROOFTOP', name: 'Rooftop', description: 'd', prompt: 'p', timeOfDay: 'day' }, { id: 'ENV-GHAT', name: 'Ghat', description: 'd', prompt: 'p', timeOfDay: 'day' }];
  bible.characters.push({ id: 'CH-MEERA', fields: { id: 'CH-MEERA', name: 'Meera', consistencyLocks: 'red scarf; braided hair', prompt: 'a girl in a red scarf', ...SHEET } });
  bible.props = [{ id: 'PROP-KITE', type: 'prop', name: 'The Kite', description: 'd', prompt: 'p', propStatePrompt: '', brandingColorNotes: '', brandingApplicationPrompt: '' }];
  bible.basics.title = 'Why Kites Fly';
  bible.basics.logline = 'A girl learns why kites fly.';
  Object.assign(bible.dna, { directorMode: 'intimate', emotionalVector: 'tender', pacingMode: 'measured', characterEnergy: 'playful', cameraBehavior: 'gliding', editRhythm: 'motivated', lightingIntent: 'natural' });
  bible.characters[1].fields.description = 'A girl of about 10 years old in a red scarf.';
  run = approveBible(withBible(run, bible));
  const script = startScript(run);
  script.chapters.forEach((c, i) => { c.title = `Part ${'ABCD'[i]}`; c.preview = `What ${'ABCD'[i]} holds`; });
  script.titlePreview = 'A story about the wind';
  const line = (text: string) => ({ speaker: 'NARRATOR (V.O.)', text });
  script.scenes = [
    { chapter: 0, slugline: 'EXT. ROOFTOP - DAWN', action: 'Meera looks up.', environment: 'ENV-ROOFTOP', characters: ['CH-MEERA'], facts: ['F1'], shots: 1, lines: [line('Why do kites fly on one day.')] },
    { chapter: 1, slugline: 'EXT. ROOFTOP - DAY', action: 'Meera holds a kite.', environment: 'ENV-ROOFTOP', characters: ['CH-MEERA', 'PROP-KITE'], facts: [], shots: 2, lines: [line('The Sun turns north. The wind rises. Kites climb.')] },
    { chapter: 2, slugline: 'EXT. GHAT - DAY', action: 'The ghat is full.', environment: 'ENV-GHAT', characters: [], facts: ['F1'], shots: 1, lines: [line('Everyone gathers by the river.')] },
    { chapter: 3, slugline: 'EXT. ROOFTOP - SUNSET', action: 'Meera smiles.', environment: 'ENV-ROOFTOP', characters: ['CH-MEERA'], facts: [], shots: 1, lines: [line('And so the day ends.')] },
  ];
  script.approved = false;
  return approveScript(withScript(run, script));
};
