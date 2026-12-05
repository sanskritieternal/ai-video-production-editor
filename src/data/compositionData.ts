/**
 * Composition presets: how the subject is placed and the frame is built (rule of thirds, leading lines, symmetry ...).
 * Plain data with no asset imports, so the agent tools, the package importer and tests can use it. Each entry has a stable id, the
 * name shown to people, words people also use (aliases, so "rule of thirds" and "thirds" find the same entry), and the phrase added
 * to the picture prompt. Image models follow composition words loosely; the phrase is a request, not a guarantee.
 */
export type CompositionPreset = { id: string; label: string; aliases: string[]; prompt: string; group: 'balance' | 'depth' | 'framing' | 'space' };

export const COMPOSITION_PRESETS: CompositionPreset[] = [
  { id: 'rule_of_thirds', label: 'Rule of Thirds', aliases: ['thirds', 'third lines'], prompt: 'composed on the rule of thirds, the subject placed on a third line', group: 'balance' },
  { id: 'centered', label: 'Centered', aliases: ['center', 'centre', 'centred', 'central'], prompt: 'subject centered in the frame', group: 'balance' },
  { id: 'symmetrical', label: 'Symmetrical', aliases: ['symmetry', 'one-point symmetry'], prompt: 'strictly symmetrical composition, mirrored left and right', group: 'balance' },
  { id: 'golden_ratio', label: 'Golden Ratio', aliases: ['golden spiral', 'fibonacci'], prompt: 'composed on the golden ratio spiral', group: 'balance' },
  { id: 'leading_lines', label: 'Leading Lines', aliases: ['lines lead', 'converging lines'], prompt: 'strong leading lines draw the eye to the subject', group: 'depth' },
  { id: 'layered_depth', label: 'Foreground / Midground / Background', aliases: ['layers', 'layered', 'depth layers', 'foreground interest'], prompt: 'layered depth with a clear foreground, midground and background', group: 'depth' },
  { id: 'deep_focus', label: 'Deep Focus', aliases: ['deep space', 'everything sharp'], prompt: 'deep focus, near and far both sharp', group: 'depth' },
  { id: 'frame_within_frame', label: 'Frame Within a Frame', aliases: ['natural frame', 'doorway frame', 'window frame'], prompt: 'the subject seen through a frame within the frame (a doorway, a window or an arch)', group: 'framing' },
  { id: 'over_shoulder_foreground', label: 'Foreground Obstruction', aliases: ['foreground blur', 'peeking', 'obscured foreground'], prompt: 'out-of-focus foreground element partly framing the subject', group: 'framing' },
  { id: 'negative_space', label: 'Negative Space', aliases: ['empty space', 'breathing room', 'minimalist'], prompt: 'generous negative space around a small subject', group: 'space' },
  { id: 'headroom_tight', label: 'Tight Framing', aliases: ['tight', 'cropped', 'tight crop'], prompt: 'tight framing that crops close around the subject', group: 'space' },
  { id: 'looking_room', label: 'Looking Room', aliases: ['lead room', 'nose room', 'eyeline space'], prompt: 'extra space in front of the subject in the direction they look', group: 'space' },
  { id: 'low_horizon', label: 'Low Horizon', aliases: ['big sky', 'sky heavy'], prompt: 'low horizon line with a large sky', group: 'space' },
  { id: 'high_horizon', label: 'High Horizon', aliases: ['ground heavy', 'land heavy'], prompt: 'high horizon line with a large foreground', group: 'space' },
];
