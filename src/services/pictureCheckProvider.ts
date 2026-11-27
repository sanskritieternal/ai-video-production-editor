/**
 * Who looks at pictures for the checks (Check frames, the continuity review, the photoreal check, burst
 * analysis, the QA vision question and the assistant's "look at this picture"). Gemini is the default.
 * Claude Code can be chosen instead: the picture goes to the user's own Claude Code sign-in as an image block,
 * with no tools and no project files. There is no automatic fallback in either direction: a failed Claude
 * request is reported, it does not fall back to Gemini.
 */
import { assertAgentSignedIn } from './pipelineTextService.ts';

export type PictureCheckProvider = 'gemini' | 'claude-code';
export type PictureCheckImage = { base64: string; mimeType: string; label?: string };

export const PICTURE_CHECK_PROVIDER_KEY = 'picture_check_provider_v1';

export const PICTURE_CHECK_PROVIDERS: ReadonlyArray<{ id: PictureCheckProvider; label: string; note: string }> = [
  { id: 'gemini', label: 'Gemini', note: 'Uses your Gemini API key and its daily limits.' },
  { id: 'claude-code', label: 'Claude Code', note: 'Uses your Claude Code sign-in and its limits, no Gemini key. About 5 to 15 seconds for one picture, 30 to 60 seconds for a continuity review (it sends several). Desktop app only.' },
];

const storage = (): Storage | null => {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
};

export const getPictureCheckProvider = (): PictureCheckProvider => {
  const stored = storage()?.getItem(PICTURE_CHECK_PROVIDER_KEY);
  return stored === 'claude-code' ? 'claude-code' : 'gemini';
};

export const setPictureCheckProvider = (provider: PictureCheckProvider): PictureCheckProvider => {
  const next: PictureCheckProvider = provider === 'claude-code' ? 'claude-code' : 'gemini';
  try { storage()?.setItem(PICTURE_CHECK_PROVIDER_KEY, next); } catch { /* the choice just does not persist */ }
  return next;
};

export const isPictureCheckViaClaude = () => getPictureCheckProvider() === 'claude-code';

/** Claude reads pictures up to about 1568 px on the long side and 5 MB each; larger ones are shrunk first. */
export const CLAUDE_PICTURE_MAX_SIDE = 1568;

export const shrinkPictureForClaude = async (image: PictureCheckImage): Promise<PictureCheckImage> => {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return image;
  try {
    const element = new Image();
    const loaded = new Promise<void>((resolve, reject) => { element.onload = () => resolve(); element.onerror = () => reject(new Error('decode')); });
    element.src = `data:${image.mimeType || 'image/png'};base64,${image.base64}`;
    await loaded;
    const longSide = Math.max(element.naturalWidth, element.naturalHeight);
    if (!longSide || (longSide <= CLAUDE_PICTURE_MAX_SIDE && image.base64.length < 3_000_000)) return image;
    const scale = Math.min(1, CLAUDE_PICTURE_MAX_SIDE / longSide);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(element.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(element.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) return image;
    context.drawImage(element, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    return { ...image, mimeType: 'image/jpeg', base64: dataUrl.slice(dataUrl.indexOf(',') + 1) };
  } catch {
    return image;
  }
};

/** Ask Claude Code about one or more pictures and return its answer as text. Throws a sentence the user can read. */
export const askClaudeAboutPictures = async (
  prompt: string,
  images: PictureCheckImage[],
  options: { timeoutMs?: number } = {},
): Promise<string> => {
  const bridge = typeof window === 'undefined' ? null : (window as any).electron?.localAgents;
  if (!bridge || typeof bridge.generateText !== 'function') throw new Error('Checking pictures with Claude Code works in the desktop app only. Choose Gemini under Settings, Local agents, Picture checks.');
  if (images.length === 0) throw new Error('There is no picture to check.');
  await assertAgentSignedIn('claude-code-agent');
  const shrunk = await Promise.all(images.map(shrinkPictureForClaude));
  const requestId = `picture-check-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  try {
    const { text } = await bridge.generateText({
      prompt,
      images: shrunk,
      requestId,
      agent: 'claude-code',
      timeoutMs: Math.min(600000, Math.max(30000, Number(options.timeoutMs) || 180000)),
    });
    return String(text || '');
  } catch (error) {
    // Electron prefixes errors from the main process with its own wording; show only the reason.
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(message.replace(/^Error invoking remote method '[^']+':\s*(?:Error:\s*)?/, ''));
  }
};
