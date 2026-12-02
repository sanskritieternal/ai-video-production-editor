// Explainer videos (APP-157, plan 37, step 3): the styles. A style is data: the board the drawings are made on, the colours around it, the pen, and the
// words put in front of every picture request so all the pictures of one video look like they were drawn by the same hand. More styles are more entries here.

/** How the board is drawn: a plain white or dark board, ruled paper, old paper, a blueprint grid, or a classic marker board with its tray. */
export type BoardKind = 'whiteboard' | 'chalkboard' | 'notebook' | 'parchment' | 'blueprint' | 'marker-board';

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
  /** What the board's own markings are drawn in: the ruled lines or the grid, and a second mark (the margin line, the heavy grid line, the tray). */
  lineColour: string;
  accentColour: string;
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
    lineColour: '#E3E6EA',
    accentColour: '#C9CED6',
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
    lineColour: '#35493F',
    accentColour: '#5E3C22',
    penBody: '#E8DCC2',
    penCap: '#F5F5F5',
    picturePromptPrefix: 'A chalk drawing on a plain pure black background: simple clear white chalk outline drawing with thick even strokes and one or two soft pastel chalk accents, no shading, no gradients, no texture, no text, letters or numbers, centred with a wide empty margin around it. It shows:',
    captionStyleId: 'clean-white',
  },
  {
    id: 'lined-notebook',
    name: 'Lined Notebook',
    bestFor: 'Study notes and tips: blue ballpoint sketches on ruled paper.',
    board: 'notebook',
    boardColour: '#FBF8EE',
    frameColour: '#2F3E63',
    rimColour: '#1F2A47',
    lineColour: '#C5D3EC',
    accentColour: '#E3A1A1',
    penBody: '#1E3A8A',
    penCap: '#E5E7EB',
    picturePromptPrefix: 'A hand-drawn blue ballpoint pen sketch on a plain pure white background: simple clear thin blue outline drawing with even lines and a little light hatching, no shading, no gradients, no texture, no paper lines, no text, letters or numbers, centred with a wide empty margin around it. It shows:',
    captionStyleId: 'pen-note',
  },
  {
    id: 'storybook-parchment',
    name: 'Storybook Parchment',
    bestFor: 'History and tales: brown ink drawings with soft colour washes on old paper.',
    board: 'parchment',
    boardColour: '#EEDDB8',
    frameColour: '#5A3E2B',
    rimColour: '#3F2A1B',
    lineColour: '#B98E55',
    accentColour: '#8A6038',
    penBody: '#6B4A2F',
    penCap: '#C9A66B',
    picturePromptPrefix: 'A storybook ink illustration on a plain pure white background: simple clear brown ink outline drawing with fine even lines and one or two flat muted watercolour accents, no shading, no gradients, no texture, no paper, no text, letters or numbers, centred with a wide empty margin around it. It shows:',
    captionStyleId: 'soft-serif',
  },
  {
    id: 'blueprint-plans',
    name: 'Blueprint Plans',
    bestFor: 'How things work and build: white technical line drawings on blueprint blue.',
    board: 'blueprint',
    boardColour: '#12408C',
    frameColour: '#0A2A5E',
    rimColour: '#7FB0FF',
    lineColour: '#5E8FD6',
    accentColour: '#9CC3FF',
    penBody: '#E5E7EB',
    penCap: '#FBBF24',
    picturePromptPrefix: 'A technical blueprint line drawing on a plain pure solid dark blue background: simple clear thin white and pale blue lines like an engineer\'s drawing, no shading, no gradients, no grid, no text, letters, numbers or measurements, centred with a wide empty margin around it. It shows:',
    captionStyleId: 'quiet-mono',
  },
  {
    id: 'marker-board',
    name: 'Marker Board',
    bestFor: 'Meetings and training: black marker drawings with red and green accents on a classic board.',
    board: 'marker-board',
    boardColour: '#FFFFFF',
    frameColour: '#AEB5BF',
    rimColour: '#8C95A1',
    lineColour: '#7D8794',
    accentColour: '#DC2626',
    penBody: '#1F2937',
    penCap: '#DC2626',
    picturePromptPrefix: 'A whiteboard marker drawing on a plain pure white background: simple bold black marker outline drawing with thick even lines and a few red and green marker accents, no fills, no shading, no gradients, no texture, no text, letters or numbers, centred with a wide empty margin around it. It shows:',
    captionStyleId: 'marker-block',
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
  for (const key of ['boardColour', 'frameColour', 'rimColour', 'lineColour', 'accentColour', 'penBody', 'penCap'] as const) if (!HEX.test(style[key])) problems.push(`${key} must be a colour like #24352F`);
  if (!/\bno text\b/i.test(style.picturePromptPrefix)) problems.push('the picture words must say there is no text in the picture');
  if (!style.picturePromptPrefix.trim().endsWith(':')) problems.push('the picture words must end with a colon, so what the scene shows follows them');
  if (!captionStyleIds.includes(style.captionStyleId)) problems.push(`the caption look "${style.captionStyleId}" does not exist`);
  return problems;
};
