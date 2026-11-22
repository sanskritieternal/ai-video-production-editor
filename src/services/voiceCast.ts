// Who speaks each line of a script and with which voice, for pages other than the Voice page (ScriptFlow's narration).
// It decides exactly what the Voice page decides for the same names: a project character with a locked voice speaks
// with it; every other speaker gets the voice saved for the name on the Voice page, else the next unused voice of the
// page's language (see assignSpeakerVoices); lines before any name use the page's main voice. Pure logic.
import { describeProfile, profileSettings, voiceForSpeaker, type CharacterLike, type VoiceSettingsLike } from './characterVoice.ts';
import { assignSpeakerVoices, type VoiceOption } from './voiceSpeakers.ts';

export type CastSource = 'character' | 'saved' | 'assigned' | 'main';

export type CastEntry = {
  speaker: string;
  /** A character's locked voice, a voice chosen for the name on the Voice page, the next free voice, or the page's main voice. */
  source: CastSource;
  voice: string;
  engine: string;
  /** The project character the name matched (only for source "character"). */
  characterName?: string;
  /** "Meera's locked voice, ElevenLabs · cloned voice" or the voice id. */
  detail: string;
  lines: number;
};

export type CastPlan = {
  /** One per distinct name, in order of first appearance. */
  entries: CastEntry[];
  /** The speaker of each line (null before any name). */
  speakers: Array<string | null>;
  /** Per line: a character's locked voice with its own engine, or null when the line follows the page's engine. */
  fixed: Array<VoiceSettingsLike | null>;
  /** Per line: the voice of the page's engine (the main voice when there is no name). */
  voices: string[];
};

export type CastContext = {
  /** The Voice page's engine and main voice. */
  engine: string;
  mainVoice: string;
  characters: CharacterLike[];
  /** The voices of that engine a speaker can get; empty when the engine has no list (only saved choices are used then). */
  options: VoiceOption[];
  /** Voices chosen for names on the Voice page, for this engine. */
  saved?: Record<string, string>;
};

export const planCast = (speakers: Array<string | null>, ctx: CastContext): CastPlan => {
  const names = [...new Set(speakers.filter((name): name is string => Boolean(name)))];
  const saved = ctx.saved || {};
  const assigned = assignSpeakerVoices(names, ctx.mainVoice, ctx.options, saved);
  const matches = new Map(names.map((name) => [name, voiceForSpeaker(name, ctx.characters)] as const));
  const entries: CastEntry[] = names.map((speaker) => {
    const lines = speakers.filter((name) => name === speaker).length;
    const match = matches.get(speaker);
    if (match) {
      return { speaker, source: 'character', voice: match.profile.voice, engine: match.profile.engine, characterName: match.character.name, detail: `${match.character.name}'s locked voice, ${describeProfile(match.profile)}`, lines };
    }
    const voice = assigned[speaker] || ctx.mainVoice;
    const source: CastSource = saved[speaker] && saved[speaker] === voice ? 'saved' : voice === ctx.mainVoice ? 'main' : 'assigned';
    return { speaker, source, voice, engine: ctx.engine, detail: voice, lines };
  });
  return {
    entries,
    speakers: [...speakers],
    fixed: speakers.map((name) => { const match = name ? matches.get(name) : null; return match ? profileSettings(match.profile) : null; }),
    voices: speakers.map((name) => (name && assigned[name]) || ctx.mainVoice),
  };
};

/** True when anything differs from "every line in the page's voice": a character's voice or another voice for a name. */
export const castIsMixed = (plan: CastPlan, mainVoice: string): boolean =>
  plan.fixed.some(Boolean) || plan.voices.some((voice) => voice !== mainVoice);
