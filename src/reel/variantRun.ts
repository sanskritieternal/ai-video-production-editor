import type { UnsupportedClaim } from './adScript.ts';
import { layoutVoiceTrack, type ReelVoiceTrack, type SpokenClip } from './reelVoice.ts';
import type { ScriptVariant } from './variants.ts';

/**
 * Makes the chosen versions one after another. Every different line of text is spoken once and its clip is reused by every version that
 * has it (the body, and the original hook or call to action), so ten versions do not mean ten times the voice. A version whose new lines
 * the claim check flags is NOT made: it is marked "needs review". One version failing does not stop the others.
 */

export type VariantStatus = 'waiting' | 'voice' | 'render' | 'done' | 'needs-review' | 'error' | 'skipped';

export type VariantResult = { number: number; status: VariantStatus; path?: string; error?: string; claims?: UnsupportedClaim[] };

export type VariantSteps = {
  speak: (text: string) => Promise<SpokenClip>;
  render: (track: ReelVoiceTrack, variant: ScriptVariant) => Promise<{ path: string }>;
  claims: (variant: ScriptVariant) => UnsupportedClaim[];
};

export type VariantHooks = { onStatus?: (result: VariantResult) => void; shouldStop?: () => boolean };

export const runVariants = async (variants: ScriptVariant[], steps: VariantSteps, hooks: VariantHooks = {}): Promise<VariantResult[]> => {
  const results: VariantResult[] = variants.map((variant) => ({ number: variant.number, status: 'waiting' }));
  const set = (index: number, patch: Partial<VariantResult>) => { results[index] = { ...results[index], ...patch }; hooks.onStatus?.(results[index]); };
  const spoken = new Map<string, Promise<SpokenClip>>();
  const speakOnce = (text: string): Promise<SpokenClip> => {
    let clip = spoken.get(text);
    if (!clip) {
      clip = steps.speak(text);
      spoken.set(text, clip);
      // A failed line is tried again by the next version that needs it, not remembered as failed.
      clip.catch(() => { if (spoken.get(text) === clip) spoken.delete(text); });
    }
    return clip;
  };
  for (let i = 0; i < variants.length; i += 1) {
    if (hooks.shouldStop?.()) { for (let j = i; j < variants.length; j += 1) set(j, { status: 'skipped' }); break; }
    const variant = variants[i];
    try {
      const claims = steps.claims(variant);
      if (claims.length) { set(i, { status: 'needs-review', claims }); continue; }
      set(i, { status: 'voice' });
      const clips: SpokenClip[] = [];
      for (const line of variant.lines) {
        try { clips.push(await speakOnce(line.text)); } catch (error) { throw new Error(`“${line.text}” could not be spoken: ${error instanceof Error ? error.message : String(error)}`); }
      }
      if (hooks.shouldStop?.()) { set(i, { status: 'skipped' }); continue; }
      set(i, { status: 'render' });
      const out = await steps.render(layoutVoiceTrack(variant.lines, clips), variant);
      set(i, { status: 'done', path: out.path });
    } catch (error) {
      set(i, { status: 'error', error: error instanceof Error ? error.message : String(error) });
    }
  }
  return results;
};
