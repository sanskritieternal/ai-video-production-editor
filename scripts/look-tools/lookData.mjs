// Reads the look library the tools work from: the added looks in src/data/styleDataExtra.ts (one object per line) and the
// picture subjects in the tables of future-improvements/24-look-picture-prompts.md and 25-more-looks.md.
import { readFileSync } from 'node:fs';

export const PICTURE_ENDING = 'wide 16:10 frame, original scene, no text, no logos, no watermark, no recognisable real person, no film or game characters';
export const BASE_NEGATIVE = 'text, logos, watermark, famous film stills, recognisable characters, recognisable real people';
/** The scene every render test uses, so frames made with different looks can be compared. */
export const NEUTRAL_SUBJECT = 'A young woman and her small dog walk across a market square, a clock tower and a few market stalls behind them, wide shot, daytime';

const quoted = (text, key) => new RegExp(`${key}: (['"])(.+?)\\1`).exec(text)?.[2];

/** Looks from the source text of styleDataExtra.ts: id, label, group, prompt and avoid (empty when none). */
export const parseLooks = (source) => source.split(/\r?\n/)
  .filter((line) => /^\s*\{ id: '/.test(line))
  .map((line) => {
    const prompt = /prompt: (['"])(.+?)\1(?:, avoid:|\s*\},?$)/.exec(line)?.[2];
    return { id: /id: '([^']+)'/.exec(line)[1], label: quoted(line, 'label'), group: /group: '([^']+)'/.exec(line)?.[1] || '', prompt, avoid: quoted(line, 'avoid') || '' };
  });

/** Subjects from markdown table rows like `| look-id | subject |` (also three-column rows `| id | name | subject |`). */
export const parseSubjects = (markdown) => {
  const out = {};
  for (const line of markdown.split(/\r?\n/)) {
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    if (cells.length >= 2 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(cells[0])) out[cells[0]] = cells[cells.length - 1];
  }
  return out;
};

/** The text sent to the image model for a look's picture: subject, then the look's own prompt, then the common ending. */
export const buildPicturePrompt = (subject, look) => ({
  id: look.id,
  label: look.label,
  prompt: `${subject}, ${look.prompt}, ${PICTURE_ENDING}`,
  negativePrompt: look.avoid ? `${look.avoid}, ${BASE_NEGATIVE}` : BASE_NEGATIVE,
});

export const loadLooks = (file) => parseLooks(readFileSync(file, 'utf8'));
