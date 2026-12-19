// The finishing steps of an Autonomous run (plan 100 follow-up): record the narration, assemble the rough cut. They do what the
// Narrator panel's "Record narrator" and "Assemble rough cut" buttons do, without the questions, and report a problem instead of
// carrying on when something is missing, so the run can wait for the person.

import type { MediaItem, ReferenceItem, ShotPrompt, StoryBible } from '../types';
import type { StudioToolContext } from '../mcp/toolModules';
import { isNarratorVoice, shotsToRecord, type NarratorVoice } from './narratorVoice.ts';
import { checkSpend, recordSpend } from './spendGuard.ts';
import { shotSpans } from './cueTimeline.ts';

type Setter<T> = (update: (previous: T) => T) => void;

export type FinishDeps = {
  shots: ShotPrompt[];
  storyBible: StoryBible;
  references: ReferenceItem[];
  setShotPrompts: Setter<ShotPrompt[]>;
  setMediaItems: Setter<MediaItem[]>;
  setStoryBible: Setter<StoryBible>;
  context?: StudioToolContext;
  /** The saved file of a clip held as video data (the exporter reads files, not data). */
  clipSourceUrl?: (shot: ShotPrompt) => string | undefined;
};

export type FinishAnswer = { pending: number; detail?: string; problem?: string };

const DEFAULT_NARRATOR: NarratorVoice = { provider: 'gemini', voice: 'Kore' };

const narratorOf = (deps: FinishDeps): NarratorVoice => (isNarratorVoice(deps.storyBible.narratorVoice) ? deps.storyBible.narratorVoice : DEFAULT_NARRATOR);
const resolvedNarrator = async (deps: FinishDeps) => {
  // Loaded when needed: the voice engines pull in browser-only code that the checks below do not use.
  const [{ resolveVoice }, { settingsVoiceDefault }] = await Promise.all([import('./resolveVoice.ts'), import('./speakResolved.ts')]);
  return resolveVoice({ characters: deps.references.filter((reference) => reference.type === 'character'), narrator: narratorOf(deps), defaults: settingsVoiceDefault() });
};

/** The "Voice" setting that means the editor does not record at all: the video model speaks, or there is no voice. */
const recordsNarration = (storyBible: StoryBible): boolean => storyBible.voiceSource !== 'model' && storyBible.voiceSource !== 'none';

export const narrationStatus = (deps: FinishDeps): FinishAnswer => {
  const lines = shotsToRecord(deps.shots);
  if (lines.length === 0) return { pending: 0, detail: 'no spoken line is waiting for a recording' };
  if (!recordsNarration(deps.storyBible)) return { pending: 0, detail: `the Voice setting is "${deps.storyBible.voiceSource === 'none' ? 'No voice' : 'Video model speaks'}", so nothing is recorded` };
  return { pending: lines.length };
};

/** Records every spoken line with the one narrator voice. Stops at the first error and says so as a problem. */
export const recordNarrationForRun = async (deps: FinishDeps, cancelled: () => boolean = () => false): Promise<{ detail: string; problem?: string }> => {
  const lines = shotsToRecord(deps.shots);
  if (lines.length === 0) return { detail: 'every spoken line already has a recording' };
  const resolved = await resolvedNarrator(deps);
  const [{ speakResolved }, { describeVoiceUsed }] = await Promise.all([import('./speakResolved.ts'), import('./resolveVoice.ts')]);
  const decision = checkSpend({ items: lines.length, provider: 'voice' });
  if (!decision.ok) return { detail: 'not started', problem: decision.reason || 'The spending limit stops the narration.' };
  let made = 0;
  let lastError = '';
  for (const line of lines) {
    if (cancelled()) break;
    try {
      const item = await speakResolved(String(line.voiceoverText).trim(), resolved);
      const named = { ...item, name: `Shot ${line.shot} Narrator` };
      deps.setMediaItems((previous) => [...previous, named]);
      deps.setShotPrompts((previous) => previous.map((shot) => (shot.shot === line.shot ? { ...shot, voiceoverUrl: named.url } : shot)));
      recordSpend({ provider: 'voice' });
      made += 1;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      break;
    }
  }
  if (made > 0) deps.setStoryBible((previous) => ({ ...previous, voiceSource: 'provider' }));
  const detail = `${made} of ${lines.length} recorded with ${describeVoiceUsed(resolved)}`;
  return lastError ? { detail, problem: `${made} of ${lines.length} lines were recorded, then it stopped: ${lastError}` } : { detail };
};


/** The rough cut is "done" once every filmed shot has a clip on the Timeline. */
export const roughCutStatus = (deps: FinishDeps): FinishAnswer => {
  if (!deps.context) return { pending: 0, problem: 'The Timeline is not available here, so the rough cut cannot be assembled.' };
  const filmed = deps.shots.filter((shot) => shot.videoUrl);
  if (filmed.length === 0) return { pending: 0, detail: 'no shot has a clip yet' };
  const spans = shotSpans(deps.context.getState(), filmed);
  return filmed.every((shot) => spans.has(shot.shot)) ? { pending: 0, detail: 'every filmed shot is already on the Timeline' } : { pending: 1 };
};

/** Filmed shots, their recordings and subtitles, in shot order, after what is on the Timeline (the same as "Assemble rough cut"). */
export const assembleRoughCutForRun = async (deps: FinishDeps): Promise<{ detail: string; problem?: string }> => {
  const context = deps.context;
  if (!context) return { detail: 'not started', problem: 'The Timeline is not available here, so the rough cut cannot be assembled.' };
  const { applyRoughCut, describeResult, makeTransparentTextMedia, musicMixOptions, planRoughCut, shotClipMedia, timelineEnd, withMeasuredDurations } = await import('./roughCut.ts');
  const state = context.getState();
  const byUrl = (url?: string | null) => (url ? state.mediaItems.find((item) => item.url === url) || null : null);
  const ordered = [...deps.shots].sort((a, b) => a.shot - b.shot);
  const pieces = ordered
    .map((shot) => ({ label: `Shot ${shot.shot}`, text: String(shot.voiceoverText || '').trim(), video: byUrl(shot.videoUrl) || shotClipMedia(shot, deps.clipSourceUrl?.(shot)), voice: byUrl(shot.voiceoverUrl) }))
    .filter((piece) => piece.video || piece.voice);
  if (!pieces.length) return { detail: 'no shot has a filmed clip or a recording yet' };
  const narrationUrls = new Set(deps.shots.map((shot) => shot.voiceoverUrl).filter(Boolean));
  const music = state.mediaItems.filter((item) => item.type === 'audio' && !narrationUrls.has(item.url) && !/narrator|voiceover/i.test(item.name || ''));
  const musicItem = music.find((item) => /music|soundtrack|score/i.test(item.name || '')) || music[0];
  const withMusic = deps.shots.some((shot) => shot.musicCue?.trim()) && Boolean(musicItem);
  const options = { clips: true, voice: true, subtitles: true, crossFade: 0.5, ...(withMusic && musicItem ? { music: musicItem, ...musicMixOptions(deps.storyBible.musicMix) } : {}) };
  const { getVideoDuration } = await import('../utils/helpers');
  const measured = await withMeasuredDurations(pieces, (url) => getVideoDuration(url));
  const plan = planRoughCut(measured, options, timelineEnd(context.getState().timelineClips));
  const result = applyRoughCut(context, plan, options, makeTransparentTextMedia);
  return { detail: `${describeResult(result)}${result.warnings.length ? ` (${result.warnings.slice(0, 2).join('; ')})` : ''}` };
};
