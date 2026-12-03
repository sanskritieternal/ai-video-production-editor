// Explainer videos (APP-157): saved work. What the page holds (the narration, the plan, the voice and the pictures) is kept as a draft in the app's data folder,
// so closing the page, or the app, loses nothing and a picture that cost credit is never made twice. This file is the pure part: the shape of a draft, what is
// kept of it when it is read back, and the rules for names. The store that writes the files is electron/explainer-drafts.js.
import { REEL_LANGUAGES } from '../reel/reelTypes.ts';
import type { PictureCue, SceneText } from './scenePlan.ts';
import { EXPLAINER_STYLES } from './styles.ts';

export type DraftSettings = {
  /** Which path the work is on: pictures drawn on a board, or video clips of a stick figure. */
  kind: 'whiteboard' | 'stickman';
  mode: 'topic' | 'script';
  topic: string;
  topicScenes: number;
  script: string;
  language: string;
  styleId: string;
  aspect: '16:9' | '9:16';
  speed: 'slow' | 'normal' | 'fast';
  sceneCount: number;
  voiceName: string;
  captionsOn: boolean;
  captionStyleId: string;
  routeId: string;
  /** The video model of the stickman path. */
  videoRouteId: string;
  /** The stickman path: start each clip from the last picture of the one before it (only on a video model that takes a start picture). */
  keepFigure: boolean;
};

export type DraftTrack = {
  clips: Array<{ index: number; url: string; offset: number; duration: number; timing: 'voice' | 'estimated' }>;
  words: Array<{ text: string; start: number; end: number }>;
  lines: unknown[];
  totalSeconds: number;
  /** The type of each clip's audio, so it can be played again. */
  clipMimes: string[];
};

export type ExplainerDraft = {
  version: 1;
  id: string;
  name: string;
  savedAt: number;
  settings: DraftSettings;
  planned: { scenes: SceneText[]; cues: PictureCue[][] } | null;
  plannedFrom: string;
  track: DraftTrack | null;
  /** The pictures that were made: their place in the plan (scene-cue) and the file that holds them. */
  pictures: Record<string, string>;
  /** The pictures that failed, with the provider's own message, so a retry knows what is left. */
  failed: Record<string, string>;
  /** The stickman clips that were made: the scene's number and the file that holds the video. */
  clips: Record<string, string>;
  clipsFailed: Record<string, string>;
};

export const DRAFT_LIMITS = { maxDrafts: 40, maxFilesPerDraft: 160, maxFileBytes: 250 * 1024 * 1024 };

const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/;
const FILE = /^(pic-\d{1,3}-\d{1,2}|clip-\d{1,3}|vid-\d{1,3})$/;
const SCENE = /^\d{1,3}$/;
const PLACE = /^\d{1,3}-\d{1,2}$/;
export const isSafeDraftId = (id: unknown): id is string => typeof id === 'string' && ID.test(id);
export const isSafeDraftFile = (name: unknown): name is string => typeof name === 'string' && FILE.test(name);
export const pictureFile = (key: string) => `pic-${key}`;
export const clipFile = (index: number) => `clip-${index}`;
export const videoFile = (scene: string | number) => `vid-${scene}`;

export const newDraftId = (): string => `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const text = (value: unknown, max: number): string => (typeof value === 'string' ? value.slice(0, max) : '');
const num = (value: unknown, fallback: number, min: number, max: number): number => (typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback);

/** A short name for a draft: the topic, or the first words of the narration. */
export const draftName = (settings: Pick<DraftSettings, 'topic' | 'script'>): string => {
  const source = (settings.topic.trim() || settings.script.trim()).replace(/\s+/g, ' ');
  if (!source) return 'Untitled explainer';
  const words = source.split(' ');
  const name = words.slice(0, 7).join(' ');
  return words.length > 7 ? `${name}…` : name;
};

/** True when there is anything worth keeping: an empty page is not saved. */
export const draftHasWork = (settings: Pick<DraftSettings, 'topic' | 'script'>, planned: unknown): boolean => Boolean(settings.topic.trim() || settings.script.trim() || planned);

const sanitiseSettings = (raw: unknown): DraftSettings => {
  const s = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const style = EXPLAINER_STYLES.find((entry) => entry.id === s.styleId) ?? EXPLAINER_STYLES[0];
  return {
    kind: s.kind === 'stickman' ? 'stickman' : 'whiteboard',
    mode: s.mode === 'script' ? 'script' : 'topic',
    topic: text(s.topic, 400),
    topicScenes: Math.round(num(s.topicScenes, 5, 1, 12)),
    script: text(s.script, 60000),
    language: REEL_LANGUAGES.some((language) => language.id === s.language) ? (s.language as string) : 'en',
    styleId: style.id,
    aspect: s.aspect === '9:16' ? '9:16' : '16:9',
    speed: s.speed === 'slow' || s.speed === 'fast' ? s.speed : 'normal',
    sceneCount: Math.round(num(s.sceneCount, 0, 0, 12)),
    voiceName: text(s.voiceName, 120),
    captionsOn: s.captionsOn !== false,
    captionStyleId: text(s.captionStyleId, 80) || style.captionStyleId,
    routeId: text(s.routeId, 80),
    videoRouteId: text(s.videoRouteId, 80),
    keepFigure: s.keepFigure !== false,
  };
};

const sanitisePlanned = (raw: unknown): ExplainerDraft['planned'] => {
  const p = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  if (!p || !Array.isArray(p.scenes) || !Array.isArray(p.cues) || p.scenes.length === 0 || p.scenes.length > 40 || p.cues.length !== p.scenes.length) return null;
  const scenes: SceneText[] = [];
  for (const [i, entry] of p.scenes.entries()) {
    const e = entry as Record<string, unknown>;
    if (!e || typeof e.text !== 'string' || !e.text.trim()) return null;
    scenes.push({ index: i, text: e.text.slice(0, 8000), firstWord: Math.round(num(e.firstWord, 0, 0, 100000)), wordCount: Math.round(num(e.wordCount, 0, 0, 100000)) });
  }
  const cues: PictureCue[][] = p.cues.map((list) => (Array.isArray(list) ? list.slice(0, 3).map((cue) => ({ prompt: text((cue as Record<string, unknown>)?.prompt, 600), anchor: text((cue as Record<string, unknown>)?.anchor, 80) })) : []));
  return { scenes, cues };
};

const sanitiseTrack = (raw: unknown): DraftTrack | null => {
  const t = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  if (!t || !Array.isArray(t.clips) || !Array.isArray(t.words) || t.clips.length === 0 || t.clips.length > 40 || !Array.isArray(t.clipMimes)) return null;
  const clips = t.clips.map((clip, i) => {
    const c = clip as Record<string, unknown>;
    return { index: i, url: '', offset: num(c?.offset, 0, 0, 100000), duration: num(c?.duration, 0, 0, 100000), timing: c?.timing === 'estimated' ? ('estimated' as const) : ('voice' as const) };
  });
  const words = t.words.slice(0, 50000).map((word) => {
    const w = word as Record<string, unknown>;
    return { ...(w as object), text: text(w?.text, 120), start: num(w?.start, 0, 0, 100000), end: num(w?.end, 0, 0, 100000) };
  });
  return { clips, words, lines: Array.isArray(t.lines) ? t.lines.slice(0, 5000) : [], totalSeconds: num(t.totalSeconds, 0, 0, 100000), clipMimes: clips.map((_c, i) => text(t.clipMimes && (t.clipMimes as unknown[])[i], 60) || 'audio/mpeg') };
};

/** What is kept of a stored draft: anything that is not what the page can use is dropped or put right, and a draft that is not one at all gives null. */
export const sanitiseDraft = (raw: unknown): ExplainerDraft | null => {
  const d = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  if (!d || !isSafeDraftId(d.id)) return null;
  const settings = sanitiseSettings(d.settings);
  const planned = sanitisePlanned(d.planned);
  const track = planned ? sanitiseTrack(d.track) : null;
  const pictures: Record<string, string> = {};
  if (planned && d.pictures && typeof d.pictures === 'object') {
    for (const [key, file] of Object.entries(d.pictures as Record<string, unknown>)) if (PLACE.test(key) && file === pictureFile(key)) pictures[key] = file;
  }
  const failed: Record<string, string> = {};
  if (planned && d.failed && typeof d.failed === 'object') {
    for (const [key, message] of Object.entries(d.failed as Record<string, unknown>)) if (PLACE.test(key) && !pictures[key]) failed[key] = text(message, 300);
  }
  const clips: Record<string, string> = {};
  const clipsFailed: Record<string, string> = {};
  if (planned && d.clips && typeof d.clips === 'object') {
    for (const [scene, file] of Object.entries(d.clips as Record<string, unknown>)) if (SCENE.test(scene) && Number(scene) < planned.scenes.length && file === videoFile(scene)) clips[scene] = file;
  }
  if (planned && d.clipsFailed && typeof d.clipsFailed === 'object') {
    for (const [scene, message] of Object.entries(d.clipsFailed as Record<string, unknown>)) if (SCENE.test(scene) && Number(scene) < planned.scenes.length && !clips[scene]) clipsFailed[scene] = text(message, 300);
  }
  return {
    version: 1, id: d.id, name: text(d.name, 120).trim() || draftName(settings), savedAt: num(d.savedAt, 0, 0, 8.64e15), settings,
    planned, plannedFrom: planned ? text(d.plannedFrom, 60000) : '', track: track && track.clips.length === planned!.scenes.length ? track : null, pictures, failed, clips, clipsFailed,
  };
};

/** Every file a draft refers to: the voice clips and the pictures. Anything else in its folder is not part of it. */
export const draftFiles = (draft: ExplainerDraft): string[] => [...(draft.track ? draft.track.clips.map((_c, i) => clipFile(i)) : []), ...Object.values(draft.pictures), ...Object.values(draft.clips)];

export type DraftSummary = { id: string; name: string; savedAt: number; styleId: string; kind: 'whiteboard' | 'stickman'; scenes: number; pictures: number; clips: number; hasVoice: boolean };
export const summariseDraft = (draft: ExplainerDraft): DraftSummary => ({
  id: draft.id, name: draft.name, savedAt: draft.savedAt, styleId: draft.settings.styleId, kind: draft.settings.kind, scenes: draft.planned ? draft.planned.scenes.length : 0, pictures: Object.keys(draft.pictures).length, clips: Object.keys(draft.clips).length, hasVoice: Boolean(draft.track),
});
