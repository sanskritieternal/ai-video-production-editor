// Explainer videos (APP-157, plan 37, step 3): the styles. A style is data: the board the drawings are made on, the colours around it, the pen, and the
// words put in front of every picture request so all the pictures of one video look like they were drawn by the same hand. More styles are more entries here.

export type BoardKind = 'whiteboard' | 'chalkboard';

export type ExplainerStyle = {
  id: string;
  name: string;
  /** One line for the picker: what the style is good for. */
  bestFor: string;
  board: BoardKind;
  /** The board's colour, its frame and the thin line inside the frame. */
  boardColour: string;
  frameColour: string;
  rimColour: string;
  /** The pen drawn at the front of a stroke: its body and its cap. */
  penBody: string;
  penCap: string;
  /** Put before what each scene's picture shows; says how the pictures are drawn, not what they show. */
  picturePromptPrefix: string;
  /** The caption look a video of this style starts with (plan 35). */
  captionStyleId: string;
};

export const EXPLAINER_STYLES: readonly ExplainerStyle[] = [
  {
    id: 'doodle-explainer',
    name: 'Doodle Explainer',
    bestFor: 'Friendly how-it-works videos: bold marker doodles on a white board.',
    board: 'whiteboard',
    boardColour: '#FAFAF8',
    frameColour: '#E3E6EA',
    rimColour: '#C9CED6',
    penBody: '#F2F2F2',
    penCap: '#2563EB',
    picturePromptPrefix: 'A hand-drawn marker doodle on a plain pure white background: simple bold black outline drawing with thick even lines and one or two flat colour accents, no shading, no gradients, no texture, no text, letters or numbers, centred with a wide empty margin around it. It shows:',
    captionStyleId: 'dark-box',
  },
  {
    id: 'chalkboard',
    name: 'Chalkboard',
    bestFor: 'Lessons and history: white and pastel chalk drawings on a dark green board.',
    board: 'chalkboard',
    boardColour: '#24352F',
    frameColour: '#8A5A36',
    rimColour: '#5E3C22',
    penBody: '#E8DCC2',
    penCap: '#F5F5F5',
    picturePromptPrefix: 'A chalk drawing on a plain pure black background: simple clear white chalk outline drawing with thick even strokes and one or two soft pastel chalk accents, no shading, no gradients, no texture, no text, letters or numbers, centred with a wide empty margin around it. It shows:',
    captionStyleId: 'clean-white',
  },
];

export const getExplainerStyle = (id: string): ExplainerStyle => EXPLAINER_STYLES.find((style) => style.id === id) ?? EXPLAINER_STYLES[0];

/** The full request for one picture: the style's own words, then what this scene's picture shows. */
export const picturePrompt = (style: ExplainerStyle, shows: string): string => `${style.picturePromptPrefix} ${shows.trim().replace(/\s+/g, ' ')}`;

const HEX = /^#[0-9a-f]{6}$/i;

/** What is wrong with a style, as plain sentences; empty when it is fine. Run over the shipped styles by a test, so a new entry cannot be half filled in. */
export const checkExplainerStyle = (style: ExplainerStyle, captionStyleIds: readonly string[]): string[] => {
  const problems: string[] = [];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(style.id)) problems.push('the id must be lower-case letters, digits and single dashes');
  if (!style.name.trim()) problems.push('the name is empty');
  if (!style.bestFor.trim() || style.bestFor.length > 120) problems.push('"best for" must be one short line');
  for (const key of ['boardColour', 'frameColour', 'rimColour', 'penBody', 'penCap'] as const) if (!HEX.test(style[key])) problems.push(`${key} must be a colour like #24352F`);
  if (!/\bno text\b/i.test(style.picturePromptPrefix)) problems.push('the picture words must say there is no text in the picture');
  if (!style.picturePromptPrefix.trim().endsWith(':')) problems.push('the picture words must end with a colon, so what the scene shows follows them');
  if (!captionStyleIds.includes(style.captionStyleId)) problems.push(`the caption look "${style.captionStyleId}" does not exist`);
  return problems;
};
