// Prompts for the pictures on a character sheet's Look tab: turnaround views, expressions, material swatches, scale reference.
// Pure text, so they can be tested. The caller adds the project's style line and sends the picture request.

import type { TurnaroundViewKey } from '../types';

export type TurnaroundView = TurnaroundViewKey;

// `side` keeps its old key and its old meaning (profile facing left) so pictures saved before the right side and the three-quarter views existed still show in the same slot.
export const TURNAROUND_VIEWS: ReadonlyArray<{ key: TurnaroundView; label: string; hint: string }> = [
  { key: 'front', label: 'Front', hint: 'seen straight from the front, facing the camera' },
  { key: 'frontLeft', label: 'Front 3/4 left', hint: 'seen in a three-quarter view from the front: the whole body turned about 45 degrees toward the left side of the picture while the face still looks toward the camera, both eyes visible, the chest and belly partly facing the camera, the far shoulder partly hidden, clearly not a profile and not a straight front view' },
  { key: 'side', label: 'Left side', hint: 'seen from the exact side, in profile, facing left, the nose pointing toward the left edge of the picture, only one eye visible' },
  { key: 'back', label: 'Back', hint: 'seen from directly behind, facing away from the camera' },
  { key: 'frontRight', label: 'Front 3/4 right', hint: 'seen in a three-quarter view from the front: the whole body turned about 45 degrees toward the right side of the picture while the face still looks toward the camera, both eyes visible, the chest and belly partly facing the camera, the far shoulder partly hidden, clearly not a profile and not a straight front view' },
  { key: 'sideRight', label: 'Right side', hint: 'seen from the exact side, in profile, facing right, the nose pointing toward the right edge of the picture, only one eye visible' },
];

/** The saved keys of the turnaround pictures, for code that writes or reads them. */
export const TURNAROUND_KEYS: readonly TurnaroundView[] = TURNAROUND_VIEWS.map((view) => view.key);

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

// The pose library of the Character Sheet Master Framework (section 12.1), without "Other". Each is a whole-body pose.
export const POSE_CHOICES = [
  'Neutral Standing', 'Sitting', 'Walking', 'Running', 'Resting', 'Working',
  'Thinking', 'Listening', 'Speaking', 'Greeting', 'Praying', 'Dancing',
] as const;

// What the body does in each pose, in a few words an image model can draw.
export const POSE_DETAIL: Record<string, string> = {
  'neutral standing': 'standing upright and relaxed, weight even on both feet, arms hanging naturally at the sides, looking ahead',
  'sitting': 'sitting on a plain stool, back straight, hands resting on the knees, feet on the floor',
  'walking': 'mid-stride walking toward the viewer, one foot forward, arms swinging naturally, relaxed posture',
  'running': 'running at speed, body leaning forward, one knee lifted, arms bent and pumping, hair and clothes moving with the motion',
  'resting': 'resting at ease, leaning back against a plain wall or sitting slumped with relaxed shoulders and loose hands',
  'working': 'at work, bending slightly forward with both hands busy in front of the body as if handling something, focused',
  'thinking': 'standing in thought, one hand raised to the chin, head tilted a little, eyes looking to the side',
  'listening': 'standing attentively, head tilted toward the speaker, arms relaxed or folded loosely, calm open face',
  'speaking': 'speaking to someone, one hand lifted in an explaining gesture, mouth slightly open, facing forward',
  'greeting': 'greeting with a warm welcome, one hand raised in a wave or both palms together at the chest, friendly face',
  'praying': 'standing in prayer, palms pressed together at the chest, head slightly bowed, eyes closed, still and calm',
  'dancing': 'dancing, body turning in a graceful step, one arm extended, weight on one foot, clothes flowing with the movement',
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
    'take the identity, outfit, colours, proportions and materials from the input image, but not its camera angle or the direction it faces: draw the figure from the viewing angle asked for here, even when the input image is seen from a different side',
    'keep face, hair, outfit, colours, proportions and materials exactly as in the input image, same lighting',
    'single still image, no text, no lettering, no caption, no title, no name label, no border or frame',
  ]);
};

export const buildExpressionPrompt = (input: { name: string; description?: string; style?: string; expression: string }): string => join([
  input.style,
  subjectLine(input.name, input.description),
  'One single picture of exactly one face on a plain light background, no other faces, no expression chart',
  'use the base reference image as strict identity anchor',
  `tight close-up portrait: the head fills the frame from forehead to chin, with only a sliver of the shoulders, showing a clearly ${input.expression.trim().toLowerCase() || 'neutral'} expression${EXPRESSION_DETAIL[input.expression.trim().toLowerCase()] ? `: ${EXPRESSION_DETAIL[input.expression.trim().toLowerCase()]}` : ''}`,
  'keep facial structure, hair, skin and outfit exactly as in the input image, same lighting',
  'single still image, no text, no lettering, no caption, no title, no name label, no border or frame',
]);

export const buildPosePrompt = (input: { name: string; description?: string; style?: string; pose: string }): string => join([
  input.style,
  subjectLine(input.name, input.description),
  'One single picture of exactly one figure on a plain light background, no other figures, no pose chart or model sheet, no story action',
  'use the base reference image as strict identity anchor',
  `full body, the whole figure visible from head to feet: ${POSE_DETAIL[input.pose.trim().toLowerCase()] || `in a ${input.pose.trim().toLowerCase() || 'neutral standing'} pose`}`,
  'keep face, hair, outfit, colours, proportions and materials exactly as in the input image, same lighting',
  'single still image, no text, no lettering, no caption, no title, no name label, no border or frame',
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
  'single still image, no text, caption, title or name label except the marker lines, no border or frame',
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
