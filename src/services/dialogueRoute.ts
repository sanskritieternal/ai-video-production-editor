// Plan 57, stage 1: what a speaking on-screen character can get from the chosen video model, and the shots where it will not match.
// Pure: no saved fields, no network. The route table comes from the plan's stage 0 results.
import type { ShotPrompt } from '../types';
import { modelSpeaksFromPrompt, resolveVoiceSource, type SpeakingModelOptions, type VoiceSource } from './videoNarrationPrompt.ts';

/**
 * What a model does with a character's line:
 * recording-required  it only works from a recorded voice (Aurora, LTX Audio-to-Video)
 * recording-optional  it can use a recorded voice and also works without one
 * speaks              it says the line from the prompt, in a voice of its own
 * silent              it makes no sound at all, or its sound is switched off
 */
export type DialogueCapability = 'recording-required' | 'recording-optional' | 'speaks' | 'silent';

const RECORDING_REQUIRED = new Set(['aurora-fal', 'ltx-audio']);
const RECORDING_OPTIONAL = new Set([
  'ltx-23-pro', 'p-video', 'wan-v27-t2v-fal', 'wan-v27-i2v-fal', 'seedance-2-omni-fal', 'seedance-25-ref-fal',
]);

export const dialogueCapability = (modelId: string | null | undefined, options: SpeakingModelOptions = {}): DialogueCapability => {
  const id = String(modelId || '').toLowerCase();
  if (RECORDING_REQUIRED.has(id)) return 'recording-required';
  if (RECORDING_OPTIONAL.has(id)) return 'recording-optional';
  return modelSpeaksFromPrompt(id, options) ? 'speaks' : 'silent';
};

/** A shot whose line is spoken by a character the viewer sees. */
export const isOnScreenSpeaker = (shot: Pick<ShotPrompt, 'speakerType' | 'voiceoverText'>): boolean =>
  shot.speakerType === 'character' && Boolean(shot.voiceoverText?.trim());

export type DialogueWarningKind = 'recording-ignored' | 'recording-missing' | 'model-silent';

export type DialogueWarning = {
  shot: number;
  kind: DialogueWarningKind;
  message: string;
  /** One click that makes the shot work on this model; absent when only a different model or a recording helps. */
  fix?: { label: string; patch: Partial<Pick<ShotPrompt, 'voiceSource'>> };
};

type ShotLike = Pick<ShotPrompt, 'shot' | 'speakerType' | 'voiceoverText' | 'voiceoverUrl' | 'voiceSource' | 'videoUrl'>;

/**
 * The speaking shots that will not come out right on this model, before any credit is spent. Shots that are already
 * filmed, and shots with no voice wanted, are left out. Nothing is changed here: each warning carries its own fix.
 */
export const dialogueWarnings = (
  shots: ShotLike[],
  modelId: string | null | undefined,
  modelName: string,
  projectSource: unknown,
  options: SpeakingModelOptions = {},
): DialogueWarning[] => {
  const capability = dialogueCapability(modelId, options);
  const out: DialogueWarning[] = [];
  for (const shot of shots) {
    if (!isOnScreenSpeaker(shot) || shot.videoUrl) continue;
    const source: VoiceSource = resolveVoiceSource(shot.voiceSource, projectSource);
    if (source === 'none') continue;
    const hasRecording = Boolean(shot.voiceoverUrl);
    if (capability === 'recording-required' && !hasRecording) {
      out.push({ shot: shot.shot, kind: 'recording-missing', message: `${modelName} films only from a recorded voice, and this shot has none.` });
    } else if (capability === 'speaks' && hasRecording && source !== 'model') {
      out.push({
        shot: shot.shot,
        kind: 'recording-ignored',
        message: `${modelName} cannot use a recording, so the mouth will not follow the recorded voice.`,
        fix: { label: 'Let the model speak', patch: { voiceSource: 'model' } },
      });
    } else if (capability === 'silent') {
      out.push({ shot: shot.shot, kind: 'model-silent', message: `${modelName} makes no sound here, so this character will not speak on screen.` });
    }
  }
  return out;
};

/** The warnings in one line each, grouped by what is wrong ("Veo cannot use a recording (shots 3, 8, 9)"). */
export const summarizeDialogueWarnings = (warnings: DialogueWarning[]): Array<{ kind: DialogueWarningKind; message: string; shots: number[]; fixable: boolean }> => {
  const groups = new Map<string, { kind: DialogueWarningKind; message: string; shots: number[]; fixable: boolean }>();
  for (const warning of warnings) {
    const key = `${warning.kind}|${warning.message}`;
    const group = groups.get(key) || { kind: warning.kind, message: warning.message, shots: [], fixable: Boolean(warning.fix) };
    group.shots.push(warning.shot);
    groups.set(key, group);
  }
  return [...groups.values()];
};
