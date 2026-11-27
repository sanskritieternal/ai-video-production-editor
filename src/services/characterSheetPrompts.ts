// Prompts for the pictures on a character sheet's Look tab: turnaround views, expressions, material swatches, scale reference.
// Pure text, so they can be tested. The caller adds the project's style line and sends the picture request.

export type TurnaroundView = 'front' | 'side' | 'back';

export const TURNAROUND_VIEWS: ReadonlyArray<{ key: TurnaroundView; label: string; hint: string }> = [
  { key: 'front', label: 'Front', hint: 'seen straight from the front, facing the camera' },
  { key: 'side', label: 'Side', hint: 'seen from the exact side, in profile, facing left' },
  { key: 'back', label: 'Back', hint: 'seen from directly behind, facing away from the camera' },
];

// The first eight are the original set (kept so old projects and habits work); the rest come from the Character Sheet Master
// Framework (16 core and 14 advanced expressions; "Fearful" is the same as "Afraid" here). 32 in all.
export const EXPRESSION_CHOICES = [
  'Neutral', 'Happy', 'Sad', 'Angry', 'Surprised', 'Afraid', 'Thinking', 'Laughing',
  'Confused', 'Disgusted', 'Excited', 'Curious', 'Calm', 'Worried', 'Embarrassed', 'Proud', 'Frustrated', 'Loving',
] as const;
export const EXPRESSION_CHOICES_MORE = [
  'Sarcastic', 'Mischievous', 'Suspicious', 'Exhausted', 'Determined', 'Devotional', 'Peaceful',
  'Compassionate', 'Nostalgic', 'Shocked', 'Guilty', 'Relieved', 'Awe', 'Melancholy',
] as const;
export const ALL_EXPRESSION_CHOICES: readonly string[] = [...EXPRESSION_CHOICES, ...EXPRESSION_CHOICES_MORE];

// A name alone ("awe", "guilty") does not tell an image model what a face does; these say it in a few words of what shows on a face.
export const EXPRESSION_DETAIL: Record<string, string> = {
  sarcastic: 'a knowing half-smile with one raised eyebrow',
  mischievous: 'a sly playful grin and bright eyes',
  suspicious: 'narrowed eyes and a sideways look',
  exhausted: 'heavy eyelids, tired eyes and a slack mouth',
  determined: 'a set jaw, a steady focused gaze and firm brows',
  devotional: 'soft lowered eyes, a calm reverent face',
  peaceful: 'relaxed brows, soft eyes and a faint gentle smile',
  compassionate: 'warm gentle eyes and softly raised inner brows',
  nostalgic: 'a wistful faraway gaze and a faint smile',
  shocked: 'wide eyes and an open mouth',
  guilty: 'averted eyes and slightly drawn-together brows',
  relieved: 'softened brows, loosened mouth and a small exhale',
  awe: 'wide open eyes, raised brows and slightly parted lips',
  melancholy: 'quiet downcast eyes and a gently drooping mouth',
  embarrassed: 'a shy sideways glance and a bashful smile',
  disgusted: 'a wrinkled nose and a curled upper lip',
  frustrated: 'tense brows and a tight mouth',
  loving: 'tender eyes and a soft warm smile',
};

const MATERIAL_WORDS = [
  'leather', 'linen', 'cotton', 'silk', 'wool', 'denim', 'velvet', 'lace', 'fur', 'canvas', 'satin',
  'brass', 'bronze', 'copper', 'gold', 'silver', 'steel', 'iron', 'chrome', 'plastic', 'rubber',
  'wood', 'bone', 'jade', 'stone', 'glass', 'fabric', 'metal', 'paper',
];

const NO_PEOPLE = 'no person, no hands, no text, no logos, no watermark';

/** The first sentence of the description: appearance only, not story events or other characters. */
export const appearanceOf = (description?: string): string => String(description || '').split(/[.;\n]/)[0].trim();

const subjectLine = (name: string, description?: string) => {
  const appearance = appearanceOf(description);
  return `Subject: ${name || 'the character'}${appearance ? `. Appearance: ${appearance}` : ''}.`;
};

const join = (parts: Array<string | undefined>) => parts.filter((part) => part && part.trim()).join('. ');

export const buildTurnaroundPrompt = (input: { name: string; description?: string; style?: string; view: TurnaroundView }): string => {
  const view = TURNAROUND_VIEWS.find((item) => item.key === input.view) || TURNAROUND_VIEWS[0];
  return join([
    input.style,
    subjectLine(input.name, input.description),
    'One single picture of exactly one figure on a plain light background, no other views, no model sheet, no story action or other subjects',
    'use the base reference image as strict identity anchor',
    `full body ${view.hint}, standing in a relaxed neutral pose, whole silhouette visible`,
    'keep face, hair, outfit, colours, proportions and materials exactly as in the input image, same lighting',
    'single still image, no text',
  ]);
};

export const buildExpressionPrompt = (input: { name: string; description?: string; style?: string; expression: string }): string => join([
  input.style,
  subjectLine(input.name, input.description),
  'One single picture of exactly one face on a plain light background, no other faces, no expression chart',
  'use the base reference image as strict identity anchor',
  `tight close-up portrait: the head fills the frame from forehead to chin, with only a sliver of the shoulders, showing a clearly ${input.expression.trim().toLowerCase() || 'neutral'} expression${EXPRESSION_DETAIL[input.expression.trim().toLowerCase()] ? `: ${EXPRESSION_DETAIL[input.expression.trim().toLowerCase()]}` : ''}`,
  'keep facial structure, hair, skin and outfit exactly as in the input image, same lighting',
  'single still image, no text',
]);

export const buildSwatchPrompt = (input: { material: string; style?: string }): string => join([
  input.style,
  `Material swatch: a flat, square, extreme close-up of ${input.material.trim() || 'the material'}`,
  'filling the whole frame, even soft light from above, visible weave, grain and surface detail, true colour',
  NO_PEOPLE,
]);

export const buildScaleReferencePrompt = (input: { name: string; description?: string; style?: string; note?: string }): string => join([
  input.style,
  subjectLine(input.name, input.description),
  'Scale reference picture on a plain light background',
  'use the base reference image as strict identity anchor',
  input.note && input.note.trim()
    ? `full body standing next to a plain measuring marker, true proportions: ${input.note.trim()}`
    : 'full body standing next to a plain measuring marker and a standard door, true human proportions',
  'keep face, outfit, colours and proportions exactly as in the input image',
  'single still image, no text except the marker lines',
]);

/** Material words found in the character's description and outfit prompts, for a first list of swatches. */
export const materialsFromText = (...texts: Array<string | undefined>): string[] => {
  const found: string[] = [];
  const haystack = texts.filter(Boolean).join(' ').toLowerCase();
  for (const word of MATERIAL_WORDS) {
    if (new RegExp(`\\b${word}\\b`).test(haystack) && !found.includes(word)) found.push(word);
  }
  return found.slice(0, 6);
};
