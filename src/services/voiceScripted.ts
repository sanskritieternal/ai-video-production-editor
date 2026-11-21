// The Voice page's way of speaking a line, wired to the app: the real engines, the browser's audio decoder and one
// memory shared by the Voice page, ScriptFlow narration and the agent tools (see voiceSpeak.ts for what it does).
import type { MediaItem } from '../types';
import { bytesToUrl, loadVoiceServer, synthesizeVoice, type VoiceEngine, type VoiceSettings } from './voiceStudio';
import { decodeMediaItem } from './voiceSampleDecode';
import { speechLevelDb } from './voiceSample';
import { ClipCache } from './voiceLineCache';
import { createSpeaker, type SpeakOptions, type SpeakStats } from './voiceSpeak';
import type { ScriptPlan } from './voiceScript';

const MAX_PIECE_KEY = 'voice_studio_max_piece_v1';

/** Choices for "Longest piece": 0 means Automatic. */
export const MAX_PIECE_CHOICES = [0, 200, 300, 500, 800, 1500] as const;

/** What an engine takes in one call when the page's choice is Automatic (0 = no limit known, so lines are not cut). */
const AUTOMATIC_LIMIT: Partial<Record<VoiceEngine, number>> = { edge: 15000, azure: 15000, windows: 15000 };

export const loadMaxPiece = (): number => {
  try {
    const value = Number(window.localStorage.getItem(MAX_PIECE_KEY));
    return Number.isFinite(value) && value >= 0 ? Math.round(value) : 0;
  } catch { return 0; }
};
export const saveMaxPiece = (value: number) => {
  try { window.localStorage.setItem(MAX_PIECE_KEY, String(Math.max(0, Math.round(value) || 0))); } catch { /* storage blocked */ }
};

/**
 * The longest text sent to the engine in one call. Automatic: Edge, Azure and Windows take 20,000 characters, so lines
 * stay whole below 15,000; the custom server is cut at 800 characters (what VoiceStudio uses) or its own limit if lower;
 * Gemini, ElevenLabs and MiniMax are not cut. A number chosen on the page applies to every engine, but never above
 * what the custom server says it takes.
 */
export const maxCharsFor = (settings: VoiceSettings, chosen: number = loadMaxPiece()): number => {
  if (settings.engine === 'custom') {
    const limit = Math.max(100, loadVoiceServer().maxChars || 4000);
    return Math.min(limit, chosen > 0 ? chosen : 800);
  }
  return chosen > 0 ? chosen : (AUTOMATIC_LIMIT[settings.engine] ?? 0);
};

const serverKey = (settings: VoiceSettings): string => {
  if (settings.engine !== 'custom') return '';
  const server = loadVoiceServer();
  return [server.baseUrl, server.mode, server.model, server.language, server.responseFormat, server.speechPath, server.templateBody].join('|');
};

const memory = new ClipCache<MediaItem>();

const speaker = createSpeaker({
  synth: synthesizeVoice,
  decode: decodeMediaItem,
  toUrl: bytesToUrl,
  cache: memory,
  maxCharsFor: (settings) => maxCharsFor(settings),
  serverKey,
});

/** Speaks a line with directives and long-text cutting; see voiceSpeak.ts. */
export const speakScripted = speaker.speak;
/** How many engine calls speaking this line would need right now (0 = all in the memory). */
export const pendingVoiceCalls = speaker.pendingCalls;
/** What speaking this line would do: its pieces, pauses and notes. */
export const planVoiceLine = (text: string, settings: VoiceSettings): ScriptPlan => speaker.planFor(text, settings);
export const forgetSpokenLines = () => memory.clear();
export type { SpeakOptions, SpeakStats };

/**
 * The speech level (dB) of each clip, for levelling speakers on the Timeline. A clip that cannot be read is left out, so it
 * plays at full volume. Needs the browser's audio decoder.
 */
export const measureSpeakerLevels = async (entries: Array<{ item: MediaItem; speaker: string | null }>): Promise<Array<{ speaker: string | null; db: number }>> => {
  const levels: Array<{ speaker: string | null; db: number }> = [];
  for (const entry of entries) {
    try {
      const decoded = await decodeMediaItem(entry.item);
      levels.push({ speaker: entry.speaker, db: speechLevelDb(decoded.samples, decoded.rate) });
    } catch { /* unreadable: left at full volume */ }
  }
  return levels;
};
