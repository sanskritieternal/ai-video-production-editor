// What the side column of wizard step 4 shows: the beats of the run's structure with their shots, a live count of narrated shots against
// the plan, and the niche's script-and-shots rules. Plain functions over the run, using the same numbers the checker uses (budgetFor,
// the scene shot counts, shotPlan), so the node tests can run them.
import { nicheLines, shareText } from './sidePanel.ts';
import { budgetFor, cardShotCount, chapterBeatIndexes, frameApplies, scriptOf } from './script.ts';
import { isWritten, shotPlan } from './shots.ts';
import type { Run } from './types.ts';

export type BeatStatus = 'under' | 'ok' | 'over';

export type BeatRow = {
  name: string;
  /** "10 to 15%" of the running time. */
  share: string;
  /** Narrated shots the plan gives the beat. */
  planned: number;
  /** Narrated shots the script scenes of the beat's chapters give it so far. */
  scripted: number;
  /** Of those, shots that have a picture prompt. */
  written: number;
  status: BeatStatus;
  /** The shot counts the share range allows, cards of the beat included. */
  allowed: { min: number; max: number };
  note: string;
};

export type LiveCount = { scripted: number; planned: number; written: number; status: BeatStatus; text: string };

export type BeatsPanel = {
  structure: string;
  beats: BeatRow[];
  count: LiveCount;
  niche: { name: string; rules: string[]; must: string[]; never: string[] } | null;
};

const statusOf = (have: number, min: number, max: number): BeatStatus => (have < min ? 'under' : have > max ? 'over' : 'ok');

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The live count: scene shots of the script against the narrated shots the brief leaves after the cards. */
export const liveCount = (run: Run): LiveCount => {
  const script = scriptOf(run);
  const budget = budgetFor(run, script);
  const scripted = script.scenes.reduce((sum, scene) => sum + scene.shots, 0);
  const written = shotPlan(run).filter((shot) => shot.kind === 'narrated' && isWritten(run, shot.key)).length;
  const status: BeatStatus = scripted < budget.narrated ? 'under' : scripted > budget.narrated ? 'over' : 'ok';
  const gap = Math.abs(scripted - budget.narrated);
  const tail = status === 'ok' ? 'on the plan' : status === 'under' ? `${plural(gap, 'shot')} short` : `${plural(gap, 'shot')} over`;
  return { scripted, planned: budget.narrated, written, status, text: `${scripted} of ${budget.narrated} narrated shots, ${tail}.` };
};

/** The beat rows: one per beat of the run's own structure, chapters of a growing beat added together. */
export const beatRows = (run: Run): BeatRow[] => {
  const beats = run.snapshots.structure?.beats ?? [];
  if (!beats.length) return [];
  const script = scriptOf(run);
  const budget = budgetFor(run, script);
  const slots = chapterBeatIndexes(beats, script.growingChapters);
  const plan = shotPlan(run);
  const framed = frameApplies(run);
  return beats.map((beat, index) => {
    const chapters = slots.map((beatIndex, chapter) => ({ beatIndex, chapter })).filter((entry) => entry.beatIndex === index).map((entry) => entry.chapter);
    const planned = chapters.reduce((sum, chapter) => sum + (budget.perChapter[chapter] ?? 0), 0);
    const scripted = script.scenes.filter((scene) => chapters.includes(scene.chapter)).reduce((sum, scene) => sum + scene.shots, 0);
    const written = plan.filter((shot) => shot.kind === 'narrated' && chapters.includes(shot.chapter) && isWritten(run, shot.key)).length;
    // Cards of the beat count toward its share ("cards included").
    let cards = 0;
    if (framed) {
      const perCard = run.snapshots.frameRules.shotsPerCard;
      if (beat.card === 'title') cards = cardShotCount(run.brief, 'title', perCard);
      else if (beat.card === 'banner') cards = cardShotCount(run.brief, 'chapter', perCard) * chapters.length;
      else if (beat.card === 'end' && index === beats.length - 1) cards = cardShotCount(run.brief, 'end', perCard);
    }
    const min = Math.floor((budget.total * beat.shareMin) / 100);
    const max = Math.ceil((budget.total * beat.shareMax) / 100);
    const status = statusOf(scripted + cards, min, max);
    const note = status === 'ok' ? '' : status === 'under' ? `Below its share (${shareText(beat.shareMin, beat.shareMax)}).` : `Above its share (${shareText(beat.shareMin, beat.shareMax)}).`;
    return { name: beat.name, share: shareText(beat.shareMin, beat.shareMax), planned, scripted, written, status, allowed: { min, max }, note };
  });
};

/** Everything the step 4 side column shows. */
export const beatsPanel = (run: Run): BeatsPanel => {
  const niche = run.snapshots.niche;
  return {
    structure: run.snapshots.structure?.name ?? '',
    beats: beatRows(run),
    count: liveCount(run),
    niche: niche ? { name: niche.name, rules: nicheLines(niche, 'scriptAndShots'), must: nicheLines(niche, 'must'), never: nicheLines(niche, 'never') } : null,
  };
};
