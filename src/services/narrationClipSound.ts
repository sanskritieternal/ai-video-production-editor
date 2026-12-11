// Clip sound under a recorded narration (plan 56 stage 1). When the narrator is recorded once and the clips are filmed under it,
// the video model should not add its own voice or music to every clip. The film says what the model may still make
// ("Clip sound under the narration"); it applies only where nobody set a Sound policy for the shot, the scene or the film, so a
// choice made on purpose always wins. Pure code (no browser), so it runs under node's test runner.

import type { AudioPolicy, ResolvedAudioPolicy } from './audioPolicy.ts';
import type { VoiceSource } from './videoNarrationPrompt.ts';

export type NarrationClipSound = 'ambience-only' | 'silent' | 'as-is';

export const NARRATION_CLIP_SOUNDS: Array<{ id: NarrationClipSound; label: string; hint: string }> = [
  { id: 'ambience-only', label: 'Ambience only', hint: 'The video model keeps room sound and effects but no voice and no music. It cannot be forced to make no music, so some clips may still have some.' },
  { id: 'silent', label: 'Silent', hint: 'No sound in the clip: the sound of the model is switched off where it can be, and removed from the clip after filming where it cannot (desktop app).' },
  { id: 'as-is', label: 'Leave as it is', hint: 'The Sound policy stays Automatic: the model makes sound as its own setting says.' },
];

export const DEFAULT_NARRATION_CLIP_SOUND: NarrationClipSound = 'ambience-only';

export const isNarrationClipSound = (value: unknown): value is NarrationClipSound =>
  NARRATION_CLIP_SOUNDS.some((entry) => entry.id === value);

/** What the app says about the clips once the narrator is recorded, for the film's "Clip sound under the narration" (APP-599). */
export const describeNarratedClips = (choice: unknown): string => {
  const id = isNarrationClipSound(choice) ? choice : DEFAULT_NARRATION_CLIP_SOUND;
  return id === 'silent' ? 'Clips are filmed silent'
    : id === 'ambience-only' ? 'Clips are filmed with room sound and effects, but no voice'
      : "Clips are filmed without speech, with the video model's own sound";
};

/** The Sound policy a choice stands for. */
export const narrationClipPolicy = (choice: unknown): AudioPolicy => {
  const id = isNarrationClipSound(choice) ? choice : DEFAULT_NARRATION_CLIP_SOUND;
  return id === 'ambience-only' ? 'ambience-only' : id === 'silent' ? 'silent' : 'auto';
};

/** True when the shot's voice is a recording laid over the clip: Recorded voiceover, or Automatic with a recording that exists. */
export const isNarratedByRecording = (voiceSource: VoiceSource, hasRecording: boolean): boolean =>
  voiceSource === 'provider' || (voiceSource === 'auto' && hasRecording);

/**
 * The Sound policy a clip is filmed with: the one resolved from the shot, scene and film, unless none of them was set and the shot
 * is narrated by a recording; then the film's "Clip sound under the narration" decides.
 */
export const effectiveAudioPolicy = (
  resolved: ResolvedAudioPolicy,
  narration: { voiceSource: VoiceSource; hasRecording: boolean; choice?: unknown; /** A character the viewer sees speaks the line (plan 57): their mouth follows the recording, so the clip is not told to be voiceless. */ onScreenSpeaker?: boolean },
): ResolvedAudioPolicy => {
  if (resolved.source !== 'default') return resolved;
  if (narration.onScreenSpeaker && narration.hasRecording) return resolved;
  if (!isNarratedByRecording(narration.voiceSource, narration.hasRecording)) return resolved;
  const policy = narrationClipPolicy(narration.choice);
  return policy === 'auto' ? resolved : { policy, source: 'narration' };
};
