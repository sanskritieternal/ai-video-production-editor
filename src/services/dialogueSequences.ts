// Plan 57, stage 5: conversations between characters, shot by shot. One speaker per shot (no two voices in one clip in this
// version). Everything here reads a shot's speech through speechTurnsOf, so a later version that allows several turns in one shot
// changes that one function and one saved field. Sequences are derived from the shots, never saved.
import type { ReferenceItem, ShotPrompt } from '../types';
import { dialogueCapability, dialogueRouteFor, hasElevenLabsVoice, isOnScreenSpeaker, resolveDialogueVoice, shotVoiceCharacter } from './dialogueRoute.ts';
import { profileFromLegacyFields, sanitizeProfile } from './characterVoice.ts';
import { resolveVoiceSource, type SpeakingModelOptions } from './videoNarrationPrompt.ts';

export type SpeechTurn = { characterId?: string; characterName: string; text: string };
export type SpeechTurns = { turns: SpeechTurn[]; /** Why the shot cannot be used as it is (more than one speaker in one shot). */ problem?: string };

type TurnShot = Pick<ShotPrompt, 'speakerType' | 'voiceoverText'> & { voiceCharacterId?: string; characters?: string[] };

// "Aarav: ..." at the start of a line. Names are short and have no sentence punctuation, so "Note: ..." style prose is not confused with it only when a second, different name follows.
const LABELLED_LINE = /^\s*([A-Z][\p{L}'’.-]*(?: [A-Z][\p{L}'’.-]*){0,2})\s*:\s*(\S.*)$/u;

/**
 * The speech of one shot, as a list of turns. Today a shot has one speaker: the turn is built from voiceoverText and the character
 * who speaks it. A line written as a script ("Aarav: ... / Meera: ...") with two different names is two turns, which this version
 * refuses with a message (split the shot, one speaker each).
 */
export const speechTurnsOf = (shot: TurnShot, references: ReferenceItem[] = []): SpeechTurns => {
  const text = String(shot.voiceoverText || '').trim();
  if (!text || shot.speakerType !== 'character') return { turns: [] };
  const labelled = text.split(/\r?\n/).map((line) => LABELLED_LINE.exec(line)).filter((match): match is RegExpExecArray => Boolean(match));
  const names = [...new Set(labelled.map((match) => match[1].trim().toLowerCase()))];
  if (names.length > 1) {
    return {
      turns: labelled.map((match) => ({ characterName: match[1].trim(), text: match[2].trim() })),
      problem: `This shot has ${names.length} speakers (${[...new Set(labelled.map((match) => match[1].trim()))].join(', ')}). Two voices in one clip are not supported yet: make one shot for each speaker.`,
    };
  }
  const character = shotVoiceCharacter(shot, references);
  return { turns: [{ characterId: character?.id, characterName: character?.name || 'The character', text }] };
};

export type SequenceShot = {
  shot: number;
  speakerId: string;
  speakerName: string;
  text: string;
  /** What is wrong with this shot's voice on the chosen model, or ''. */
  problem: string;
  /** What to do for continuity, in words. */
  hint: string;
  /** The saved fields a click would fill (only the ones that are still empty). */
  patch: Partial<Pick<ShotPrompt, 'screenSideId' | 'eyelinePresetId' | 'usePreviousShotContext'>>;
};
export type DialogueSequence = {
  scene: number | null;
  shots: SequenceShot[];
  speakers: Array<{ id: string; name: string; usable: boolean; reason: string }>;
};

type SequenceInput = {
  shots: Array<TurnShot & Pick<ShotPrompt, 'shot' | 'voiceSource' | 'videoUrl'> & { sceneNumber?: number; dialogueVoice?: unknown; screenSideId?: string; eyelinePresetId?: string; usePreviousShotContext?: boolean }>;
  references: ReferenceItem[];
  modelId?: string | null;
  options?: SpeakingModelOptions;
  projectSource?: unknown;
  filmChoice?: unknown;
};

const hasOwnVoice = (character: ReferenceItem): boolean => Boolean(sanitizeProfile(character.voiceProfile) || profileFromLegacyFields(character));

/**
 * Conversations: runs of speaking shots in one scene with at least two different speakers. A narrator shot or a shot with no line
 * inside the run does not break it; a shot of another scene does. A shot with two speakers in it is left out and named.
 */
export const dialogueSequences = (input: SequenceInput): { sequences: DialogueSequence[]; refused: Array<{ shot: number; message: string }> } => {
  const capability = dialogueCapability(input.modelId, input.options);
  const refused: Array<{ shot: number; message: string }> = [];
  const runs: Array<{ scene: number | null; items: Array<{ shot: SequenceInput['shots'][number]; turn: SpeechTurn }> }> = [];
  let current: (typeof runs)[number] | null = null;
  for (const shot of [...input.shots].sort((a, b) => a.shot - b.shot)) {
    const scene = shot.sceneNumber ?? null;
    if (current && current.scene !== scene) current = null;
    if (!isOnScreenSpeaker(shot) || resolveVoiceSource(shot.voiceSource, input.projectSource) === 'none') continue;
    const { turns, problem } = speechTurnsOf(shot, input.references);
    if (problem) { refused.push({ shot: shot.shot, message: problem }); continue; }
    if (turns.length !== 1) continue;
    if (!current) { current = { scene, items: [] }; runs.push(current); }
    current.items.push({ shot, turn: turns[0] });
  }
  const sequences: DialogueSequence[] = [];
  for (const run of runs) {
    const ids = [...new Set(run.items.map((item) => item.turn.characterId || item.turn.characterName))];
    if (ids.length < 2) continue;
    const speakers = ids.map((id) => {
      const item = run.items.find((entry) => (entry.turn.characterId || entry.turn.characterName) === id)!;
      const character = input.references.find((reference) => reference.id === item.turn.characterId);
      let usable = true;
      let reason = '';
      if (capability === 'silent') { usable = false; reason = 'The model makes no sound, so nobody can speak.'; }
      else if (!character) { usable = false; reason = 'No character is set for these shots.'; }
      else {
        const choice = resolveDialogueVoice(item.shot.dialogueVoice, input.filmChoice);
        const route = dialogueRouteFor(capability, choice, hasElevenLabsVoice(character));
        if (route.problem) { usable = false; reason = route.problem; }
        else if ((route.route === 'recording' || route.route === 'change') && !hasOwnVoice(character)) { usable = false; reason = `${character.name} has no voice chosen yet (Character Sheet, in Concept).`; }
        else if (route.route === 'change' && !hasElevenLabsVoice(character)) { usable = false; reason = `${character.name}'s voice is not an ElevenLabs voice.`; }
      }
      return { id, name: item.turn.characterName, usable, reason };
    });
    const two = ids.length === 2;
    const shots: SequenceShot[] = run.items.map((item, index) => {
      const speaker = ids.indexOf(item.turn.characterId || item.turn.characterName);
      const other = two ? speakers[1 - speaker].name : 'the other speakers';
      const side = two ? (speaker === 0 ? 'left' : 'right') : undefined;
      const look = two ? (speaker === 0 ? 'off_right' : 'off_left') : 'at_subject';
      const patch: SequenceShot['patch'] = {};
      if (side && !item.shot.screenSideId) patch.screenSideId = side;
      if (!item.shot.eyelinePresetId) patch.eyelinePresetId = look;
      if (index > 0 && item.shot.usePreviousShotContext === undefined) patch.usePreviousShotContext = true;
      const hint = two
        ? `Over ${other}'s shoulder, ${item.turn.characterName} on the ${side} of the frame, looking ${side === 'left' ? 'right' : 'left'} toward ${other}. Keep the camera on the same side of the line between them.`
        : `${item.turn.characterName} looks toward whoever is speaking; keep each speaker on their own side of the frame and the camera on one side of the line.`;
      return { shot: item.shot.shot, speakerId: ids[speaker], speakerName: item.turn.characterName, text: item.turn.text, problem: speakers[speaker].usable ? '' : speakers[speaker].reason, hint, patch };
    });
    sequences.push({ scene: run.scene, shots, speakers });
  }
  return { sequences, refused };
};
