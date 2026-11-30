/**
 * Prompt for the cinematography critique (lighting, composition, story). Pure text building, no
 * network, so the rubric can be tested. The composition line is judged against the composition
 * the shot asked for, not always against the rule of thirds.
 */

export type CinematographyPromptInput = {
  scriptContext: string;
  shotDescription: string;
  /** The image prompt of the shot, when known. */
  shotPrompt?: string;
  /** Shot type preset id (for example "big_closeup") and label (for example "Big Close-Up"). */
  shotTypeId?: string;
  shotTypeLabel?: string;
};

export type ComposeAsk = {
  /** The composition the shot asked for, one line; empty when it asked for nothing in particular. */
  composition: string;
  /** A tight crop (cropped forehead or no headroom) is what the shot type calls for. */
  tightCropOk: boolean;
};

const CENTRED = /\b(symmetr\w*|centred|centered|centre[- ]?(?:frame|framed|composition)?|center[- ]?(?:frame|framed|composition)?|dead[- ]centre|dead[- ]center|one[- ]point perspective)\b/i;
const FRAME_IN_FRAME = /\bframe[- ]within[- ]a?[- ]?frame\b|\bthrough (?:a|the) (?:doorway|window|arch|keyhole)\b/i;
const PROFILE = /\bprofile\b|\bside view\b/i;
const TOP_DOWN = /\btop[- ]?down\b|\bbird'?s[- ]eye\b|\boverhead\b|\bstraight down\b/i;
const TEXT_CARD = /\b(?:text|title|name|end|credit)s? card\b|\btitle (?:screen|slate)\b/i;
const NEGATIVE_SPACE = /\bnegative space\b/i;

const TIGHT_TYPES = new Set(['big_closeup', 'extreme_closeup', 'insert']);
const TIGHT_TEXT = /\b(?:big|extreme|tight|macro)[- ]close[- ]?up\b|\bECU\b|\bBCU\b|\bmacro\b/i;

/** Which composition the shot asked for, from its shot type and the words of its prompt. */
export const compositionTheShotAsked = (input: Pick<CinematographyPromptInput, 'shotDescription' | 'shotPrompt' | 'shotTypeId' | 'shotTypeLabel'>): ComposeAsk => {
  const text = [input.shotPrompt, input.shotDescription, input.shotTypeLabel].filter(Boolean).join(' ');
  const id = (input.shotTypeId || '').toLowerCase();
  const asked: string[] = [];
  if (CENTRED.test(text)) asked.push('a centred or symmetrical frame');
  if (FRAME_IN_FRAME.test(text) || id === 'frame_within_frame') asked.push('a frame within the frame (the subject seen through a doorway, window or arch)');
  if (PROFILE.test(text) || id === 'profile') asked.push('a profile (side-on) view');
  if (TOP_DOWN.test(text) || id === 'overhead') asked.push('a top-down view');
  if (TEXT_CARD.test(text)) asked.push('a text or title card');
  if (NEGATIVE_SPACE.test(text)) asked.push('negative space around the subject');
  const tightCropOk = TIGHT_TYPES.has(id) || TIGHT_TEXT.test(text);
  if (tightCropOk) asked.push('a tight crop on purpose');
  return { composition: asked.join('; '), tightCropOk };
};

export const buildCinematographyPrompt = (input: CinematographyPromptInput): string => {
  const ask = compositionTheShotAsked(input);
  const shotType = input.shotTypeLabel?.trim();
  const shotPrompt = input.shotPrompt?.trim();
  const compositionRule = ask.composition
    ? `Composition: judge it against what the shot asked for, which is ${ask.composition}. Do NOT mark the frame down for ignoring the rule of thirds, for being centred or symmetrical, or for breaking other conventions when that is the composition asked for.${ask.tightCropOk ? ' This is a tight shot: a crop through the forehead or with no headroom is intended and must not be penalised.' : ' Check headroom and leading lines only where they apply.'} Judge whether that composition is executed well.`
    : 'Composition: rule of thirds, leading lines, headroom, unless the shot description or prompt asks for something else (a centred, symmetrical or tight frame is fine when it is chosen).';
  return `You are a strict, world-renowned Director of Photography (DoP) like Roger Deakins. Critique this shot based on the script context.

                Script Context: "${input.scriptContext}"
                Shot Description: "${input.shotDescription}"${shotPrompt ? `
                Shot prompt: "${shotPrompt}"` : ''}${shotType ? `
                Shot type: ${shotType}` : ''}${ask.composition ? `
                Composition the shot asked for: ${ask.composition}` : ''}

                Analyze:
                1. Lighting: Does it match the emotional tone? Is it too flat?
                2. ${compositionRule}
                3. Storytelling: Does the visual reinforce the narrative beat?

                Provide a score (1-10) for each and constructive, technical feedback.`;
};
