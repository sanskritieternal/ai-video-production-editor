// A clip that must have no sound, from a model that has no switch for it (APP-558). Grok, Gemini Omni and the hosted VEO Studio make
// sound whatever they are asked. The sound policy decides, not the model: any clip filmed where the policy allows no model sound and that
// still has an audio track is cleared before it is stored on the shot. The clip with sound is kept as the version before it.

export type SilencedClip = {
  /** The clip to use: the silent copy, or the one given when nothing was removed. */
  url: string;
  removed: boolean;
  /** The clip with sound as a data address: a temporary (blob:) address is not kept when the project is saved (APP-593). */
  kept?: string;
  /** Why the sound is still there, when it could not be removed. */
  error?: string;
};

export type SilenceBridge = (payload: { data: string; mimeType: string }) => Promise<{ ok: boolean; hadAudio?: boolean; data?: string; error?: string }>;

export const silenceClip = async (
  url: string,
  read: (url: string) => Promise<{ base64: string; mimeType: string }>,
  strip: SilenceBridge | undefined,
): Promise<SilencedClip> => {
  if (!strip) return { url, removed: false, error: 'Removing sound needs the desktop app.' };
  try {
    const clip = await read(url);
    const mimeType = clip.mimeType || 'video/mp4';
    const result = await strip({ data: clip.base64, mimeType });
    if (!result.ok) return { url, removed: false, error: result.error || 'The sound could not be removed.' };
    if (!result.hadAudio || !result.data) return { url, removed: false };
    return { url: `data:${mimeType};base64,${result.data}`, kept: url.startsWith('blob:') ? `data:${mimeType};base64,${clip.base64}` : url, removed: true };
  } catch (error) {
    return { url, removed: false, error: error instanceof Error ? error.message : String(error) };
  }
};

export const SOUND_NOTE_PREFIX = 'Clip sound';

/** The line kept with the shot, so it is clear why there is one version more, or why the sound is still there. */
export const silenceNote = (clip: SilencedClip): string => {
  if (clip.removed) return `${SOUND_NOTE_PREFIX} removed: the sound policy allows none and the model added some. The clip with sound is the version before this one.`;
  return clip.error ? `${SOUND_NOTE_PREFIX} is still there: ${clip.error} Use "Remove clip sound" once the project has been saved.` : '';
};
