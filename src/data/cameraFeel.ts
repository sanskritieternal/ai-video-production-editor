// Camera-feel controls of the Filming shot card (APP-187 focus and stability, APP-190 pace).
// Three small choices, each one adds one line to the shot's motion prompt: "Focus: ...", "Camera stability: ...", "Camera pace: ...".
// Pure data. The phrases are short and written for a video model. "note" is shown to the user where a model is unlikely to follow the text.
// Camera pace is how fast the CAMERA moves, not playback speed (slow motion is a different thing and is not touched here).

export type CameraFeelKind = 'focus' | 'stability' | 'pace';

export type CameraFeelOption = { id: string; label: string; prompt: string; note?: string };

/** The label that starts the motion-prompt line of each control. */
export const CAMERA_FEEL_LABELS: Record<CameraFeelKind, string> = {
  focus: 'Focus',
  stability: 'Camera stability',
  pace: 'Camera pace',
};

const NONE: CameraFeelOption = { id: 'none', label: 'Auto', prompt: '' };

export const FOCUS_OPTIONS: CameraFeelOption[] = [
  NONE,
  { id: 'shallow', label: 'Shallow depth of field', prompt: 'shallow depth of field, the subject sharp and the background softly blurred' },
  { id: 'deep', label: 'Deep focus', prompt: 'deep focus, foreground and background both sharp' },
  { id: 'soft', label: 'Soft focus', prompt: 'soft focus, a gentle glow and low contrast' },
  { id: 'rack-subject', label: 'Rack focus to the subject', prompt: 'the focus shifts from the blurred foreground to the sharp subject', note: 'Many video models cannot change focus inside one clip. Test before relying on it.' },
  { id: 'pull-between', label: 'Focus pull between two subjects', prompt: 'the focus pulls from the first subject to the second', note: 'Many video models cannot change focus inside one clip. Test before relying on it.' },
  { id: 'held', label: 'Focus held on the subject', prompt: 'focus stays locked on the subject the whole time, no focus hunting or breathing' },
];

export const STABILITY_OPTIONS: CameraFeelOption[] = [
  NONE,
  { id: 'locked', label: 'Locked-off tripod', prompt: 'locked-off camera on a tripod, completely steady frame' },
  { id: 'gimbal', label: 'Smooth gimbal', prompt: 'smooth gimbal motion, floating and free of jitter' },
  { id: 'subtle-handheld', label: 'Subtle handheld', prompt: 'subtle handheld, slight natural sway' },
  { id: 'strong-handheld', label: 'Strong handheld', prompt: 'strong handheld, energetic and shaky, the operator is moving' },
  { id: 'found-footage', label: 'Found-footage shake', prompt: 'raw found-footage handheld, rough and unsteady shake', note: 'Strong shake can blur faces and details in some models.' },
];

export const PACE_OPTIONS: CameraFeelOption[] = [
  NONE,
  { id: 'very-slow', label: 'Very slow', prompt: 'the camera moves very slowly and smoothly', note: 'Too slow can come out as almost no movement.' },
  { id: 'slow', label: 'Slow', prompt: 'the camera moves slowly' },
  { id: 'steady', label: 'Steady', prompt: 'the camera moves at a steady, even speed' },
  { id: 'brisk', label: 'Brisk', prompt: 'the camera moves briskly' },
  { id: 'fast', label: 'Fast', prompt: 'the camera moves fast' },
  { id: 'very-fast', label: 'Very fast', prompt: 'the camera moves very fast, with urgency' },
];

export const CAMERA_FEEL_OPTIONS: Record<CameraFeelKind, CameraFeelOption[]> = {
  focus: FOCUS_OPTIONS,
  stability: STABILITY_OPTIONS,
  pace: PACE_OPTIONS,
};

/** The option with this id, or undefined for an empty or unknown id. */
export const getCameraFeelOption = (kind: CameraFeelKind, id: string | undefined): CameraFeelOption | undefined =>
  CAMERA_FEEL_OPTIONS[kind].find((option) => option.id === id);

// A rough guide only: one suggested pace and stability per genre family. Never applied without a click.
export type GenreFeelSuggestion = { family: string; keywords: string[]; pace: string; stability: string };

// Order matters: the first family with a matching keyword wins (so "Nature documentary" is nature, "Action thriller" is action).
export const GENRE_FEEL_SUGGESTIONS: GenreFeelSuggestion[] = [
  { family: 'children', keywords: ['children', 'kids', 'bedtime', 'fairy tale', 'family adventure', 'fable'], pace: 'slow', stability: 'gimbal' },
  { family: 'meditation', keywords: ['meditation', 'wellness', 'yoga', 'devotional', 'ayurveda', 'botanical', 'relaxation'], pace: 'very-slow', stability: 'locked' },
  { family: 'action', keywords: ['action', 'martial', 'superhero', 'disaster', 'survival adventure', 'war drama', 'military'], pace: 'brisk', stability: 'strong-handheld' },
  { family: 'nature', keywords: ['nature', 'wildlife', 'landscape', 'scenic', 'underwater', 'expedition', 'bird and insect'], pace: 'slow', stability: 'gimbal' },
  { family: 'documentary', keywords: ['documentary', 'explainer', 'how-to', 'biography', 'travel', 'podcast', 'interview'], pace: 'steady', stability: 'gimbal' },
  { family: 'horror', keywords: ['horror', 'slasher', 'gothic', 'paranormal', 'psychological thriller', 'cosmic'], pace: 'slow', stability: 'subtle-handheld' },
  { family: 'crime and thriller', keywords: ['noir', 'detective', 'heist', 'gangster', 'police', 'spy', 'thriller', 'mystery', 'pulp'], pace: 'steady', stability: 'subtle-handheld' },
  { family: 'music and fashion', keywords: ['music video', 'dance', 'concert', 'fashion', 'commercial', 'performance'], pace: 'brisk', stability: 'gimbal' },
  { family: 'comedy', keywords: ['comedy', 'satire', 'parody', 'mockumentary', 'sitcom'], pace: 'steady', stability: 'locked' },
  { family: 'drama', keywords: ['drama', 'romance', 'romantic', 'coming-of-age', 'family saga', 'slice of life', 'melodrama', 'tragedy', 'realism'], pace: 'steady', stability: 'subtle-handheld' },
  { family: 'fantasy and sci-fi', keywords: ['fantasy', 'sci-fi', 'space opera', 'cyberpunk', 'steampunk', 'dystopia', 'solarpunk', 'myth', 'anime'], pace: 'steady', stability: 'gimbal' },
  { family: 'historical', keywords: ['historical', 'period', 'western', 'ancient', 'medieval', 'samurai', 'pirate', 'colonial', 'frontier'], pace: 'slow', stability: 'gimbal' },
  { family: 'artistic', keywords: ['surreal', 'absurd', 'experimental', 'avant-garde', 'magical realism', 'allegory', 'abstract', 'visual poetry', 'art film', 'existential'], pace: 'slow', stability: 'gimbal' },
];

/** What each Creative DNA camera behaviour means for the shot's stability and pace (audit B-017). A suggestion only; the user applies it. */
export const BEHAVIOR_FEEL_SUGGESTIONS: Record<'locked' | 'gliding' | 'handheld' | 'aggressive', { stability: string; pace: string; label: string }> = {
  locked: { stability: 'locked', pace: 'slow', label: 'locked-off camera' },
  gliding: { stability: 'gimbal', pace: 'slow', label: 'gliding camera' },
  handheld: { stability: 'subtle-handheld', pace: 'steady', label: 'handheld camera' },
  aggressive: { stability: 'strong-handheld', pace: 'fast', label: 'aggressive camera' },
};

export const suggestCameraFeelForBehavior = (behavior: string | undefined): (GenreFeelSuggestion & { chip: string }) | undefined => {
  const hit = BEHAVIOR_FEEL_SUGGESTIONS[behavior as keyof typeof BEHAVIOR_FEEL_SUGGESTIONS];
  return hit ? { family: `behavior-${behavior}`, keywords: [], pace: hit.pace, stability: hit.stability, chip: `the project's ${hit.label}` } : undefined;
};

/** The suggestion for a genre text (comma-separated chips): the first chip, in order, that matches a family. */
export const suggestCameraFeelForGenre = (genre: string | undefined): (GenreFeelSuggestion & { chip: string }) | undefined => {
  const chips = (genre || '').split(',').map((part) => part.trim()).filter(Boolean);
  for (const chip of chips) {
    const lower = chip.toLowerCase();
    const hit = GENRE_FEEL_SUGGESTIONS.find((family) => family.keywords.some((word) => lower.includes(word)));
    if (hit) return { ...hit, chip };
  }
  return undefined;
};
