import type { AvatarVideoInput, Payload } from '../services/avatarModes.ts';
import { buildPresenterRequest, checkPresenter, type PresenterCheck, type PresenterMode } from './presenter.ts';
import type { ReelVoiceTrack } from './reelVoice.ts';

/**
 * Making the presenter video, in order: check (nothing is sent, nothing is paid, if the check refuses), the voice as one audio file,
 * the provider call, then the finished video's bytes. Everything the app provides is passed in, so this runs under node's test runner.
 * The provider call is the only step that costs money, and it is the last thing that can fail before the money is spent.
 */

export type PresenterSteps = {
  /** The voice laid into one audio file (the desktop bridge's reel:presenterAudio). */
  audio: () => Promise<Payload>;
  /** The paid provider call (generateAvatarVideo). Returns the address of the finished video. */
  generate: (request: Omit<AvatarVideoInput, 'onStatus'>) => Promise<{ url: string; duration?: number }>;
  fetchBytes: (url: string) => Promise<Uint8Array>;
  onStatus?: (message: string) => void;
};

export type PresenterVideo = { bytes: Uint8Array; seconds: number; check: PresenterCheck };

export const makePresenterVideo = async (
  input: { track: Pick<ReelVoiceTrack, 'clips'> | null; image: Payload | null; mode: PresenterMode; resolution?: '720p' | '480p' },
  steps: PresenterSteps,
): Promise<PresenterVideo> => {
  const check = checkPresenter({ track: input.track, hasImage: !!input.image, mode: input.mode });
  if (!check.ok) throw new Error(check.refusal || 'The presenter cannot be made.');
  steps.onStatus?.('Preparing the voice for the presenter…');
  const audio = await steps.audio();
  const request = buildPresenterRequest({ mode: input.mode, image: input.image as Payload, audio, resolution: input.resolution });
  steps.onStatus?.('Asking the provider for the presenter video (this is the paid step)…');
  const made = await steps.generate(request);
  if (!made.url) throw new Error('The provider returned no video.');
  steps.onStatus?.('Fetching the presenter video…');
  const bytes = await steps.fetchBytes(made.url);
  if (!bytes.length) throw new Error('The presenter video is empty.');
  return { bytes, seconds: made.duration ?? check.seconds, check };
};

/** Bytes to base64, in chunks so a long audio file does not overflow the call stack. */
export const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};
