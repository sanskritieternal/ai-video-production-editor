// Prompts for the pictures on a character sheet's Look tab: turnaround views, expressions, material swatches, scale reference.
// Pure text, so they can be tested. The caller adds the project's style line and sends the picture request.

export type TurnaroundView = 'front' | 'side' | 'back';

export const TURNAROUND_VIEWS: ReadonlyArray<{ key: TurnaroundView; label: string; hint: string }> = [
  { key: 'front', label: 'Front', hint: 'seen straight from the front, facing the camera' },
  { key: 'side', label: 'Side', hint: 'seen from the exact side, in profile, facing left' },
  { key: 'back', label: 'Back', hint: 'seen from directly behind, facing away from the camera' },
];

export const EXPRESSION_CHOICES = ['Neutral', 'Happy', 'Sad', 'Angry', 'Surprised', 'Afraid', 'Thinking', 'Laughing'] as const;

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
  `tight close-up portrait: the head fills the frame from forehead to chin, with only a sliver of the shoulders, showing a clearly ${input.expression.trim().toLowerCase() || 'neutral'} expression`,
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
