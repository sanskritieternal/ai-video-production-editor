// Title and chapter cards. An image model that is asked to write words on a banner adds words of its
// own ("CHAPTER ONE", a place name) and the video model later fades or moves the text. A text card
// instead has the model paint only the empty background, and the app draws the exact words as a text
// clip held for the whole shot.

export type TextCardShot = {
  prompt?: string;
  /** A package writes the card on a line of its own: `CARD: title | "Words" | drawn: app`. */
  description?: string;
  textCardMode?: 'app' | 'model';
  /** True when the picture was made as an empty plate for an app card. */
  cardPlate?: boolean;
  imagePath?: string;
  videoPath?: string;
};

const CARD_LEAD = /^\s*(?:an?\s+)?(?:chapter\s+|title\s+|end\s+|section\s+)?(?:banner|title card|card|title|lower third)\b/i;
const QUOTED = /["“]([^"”\n]{1,80})["”]/;

/** The exact words on a card, when the prompt is a banner/title-card prompt with its words in quotes. */
export const detectTextCard = (prompt: string | null | undefined): { text: string } | null => {
  const value = String(prompt || '').trim();
  if (!value || !CARD_LEAD.test(value)) return null;
  const match = QUOTED.exec(value);
  return match && match[1].trim() ? { text: match[1].trim() } : null;
};

// APP-733: a card named in the description ("End card: ...") whose words sit in the prompt without quotes:
// "the words The Jar That Lied in large clear lettering".
const DESCRIBED_CARD = /^\s*(?:end card|title card|chapter (?:card|banner))\b/i;
const UNQUOTED_WORDS = /\bthe\s+(?:words|text|title)\s+(.{1,80}?)\s+(?:in|with)\s+(?:large|big|bold|clear|huge)\b[^,]*\b(?:lettering|letters|typography|text|font)\b/i;

/** The words of a card the description names, taken from an unquoted "the words ... in large lettering" clause of the prompt. */
const describedCardWords = (shot: TextCardShot): string | null => {
  if (!DESCRIBED_CARD.test(String(shot.description || ''))) return null;
  const match = UNQUOTED_WORDS.exec(String(shot.prompt || ''));
  const words = match ? match[1].replace(/^["“'‘]|["”'’]$/g, '').trim() : '';
  return words || null;
};

const CARD_LINE = /(?:^|\n)\s*CARD:\s*(title|chapter|end)\b(?:\s*\|\s*"([^"]+)")?(?:\s*\|\s*drawn:\s*(video|app))?/i;

/** The card written in a shot's description (`CARD: title | "Words" | drawn: video`), when there is one. */
export const cardFromDescription = (description: string | null | undefined): { kind: 'title' | 'chapter' | 'end'; text: string; drawn?: 'video' | 'app' } | null => {
  const match = CARD_LINE.exec(String(description || ''));
  if (!match) return null;
  return { kind: match[1].toLowerCase() as 'title' | 'chapter' | 'end', text: (match[2] || '').trim(), drawn: match[3] ? match[3].toLowerCase() as 'video' | 'app' : undefined };
};

/**
 * The words on a card: from a banner or title-card prompt, or from the card line of a package. A package that says
 * `drawn: video` has the words in the picture already, so the app has nothing to draw for it.
 */
export const cardTextOf = (shot: TextCardShot): { text: string } | null => {
  const fromPrompt = detectTextCard(shot.prompt);
  if (fromPrompt) return fromPrompt;
  const card = cardFromDescription(shot.description);
  if (card && card.text && card.kind !== 'end') return { text: card.text };
  const described = describedCardWords(shot);
  return described ? { text: described } : null;
};

/**
 * Cards are drawn by the app unless the shot says the model should write them. A card known only from the card line
 * of a package is drawn by the app only when the shot says so (`textCardMode: 'app'`, set from `drawn: app`).
 */
export const usesAppTextCard = (shot: TextCardShot): boolean => {
  if (shot.textCardMode === 'model') return false;
  if (detectTextCard(shot.prompt) !== null) return true;
  if (describedCardWords(shot) !== null) return true;
  return shot.textCardMode === 'app' && cardTextOf(shot) !== null;
};

const LETTERING_CLAUSE = /\b(?:lettering|letters?|typography|font|centred|centered|large|clear|words?|banner|title card|text)\b/i;

/**
 * The prompt for the background only: the clause with the quoted words and the clauses that talk about
 * lettering are removed, "over a courtyard" becomes "a courtyard", and writing is ruled out.
 */
export const textCardPlatePrompt = (prompt: string): string => {
  const clauses = String(prompt || '').split(/\s*,\s*/).map((clause) => clause.trim()).filter(Boolean);
  const kept = clauses
    .filter((clause) => !QUOTED.test(clause) && !UNQUOTED_WORDS.test(clause) && !(LETTERING_CLAUSE.test(clause) && clause.split(/\s+/).length <= 6 && !/\b(?:over|on|in|at|with)\b/i.test(clause)))
    .map((clause) => clause.replace(/^(?:over|on|against|behind)\s+/i, ''))
    .filter(Boolean);
  const scene = kept.length ? kept.join(', ') : 'a calm empty scene';
  return `empty background plate with nothing written on it: ${scene}, no text, no letters, no numbers, no signs, no labels`;
};

/** The prompt to send for a frame: the background plate for an app card, the prompt as written otherwise. */
export const framePromptForShot = (shot: TextCardShot, prompt: string): string => (usesAppTextCard({ ...shot, prompt }) ? textCardPlatePrompt(prompt) : prompt);

export type CardStyle = { font: string; size: number; color: string };
export const DEFAULT_CARD_STYLE: CardStyle = { font: 'Georgia', size: 96, color: '#F6EEDD' };

/**
 * True when the shot already has a picture or clip and nothing says it was made as an empty background plate
 * (`cardPlate`, set when the picture is made; a picture made before that was recorded counts as unknown).
 * Such a shot may have the title written in the picture (the model was asked for "the words ..."), and
 * drawing the card on top then shows the title twice.
 */
export const titleMayBeInPicture = (shot: TextCardShot): boolean => Boolean(shot.imagePath || shot.videoPath) && shot.cardPlate !== true;

/**
 * The second pass for a card plate. The image model often paints a title of its own on a plate it was told to leave
 * empty (a retest wrote "SUNRISE SQUARE" over a town square); this asks it to take every word out of the finished
 * plate and change nothing else.
 */
export const CARD_PLATE_CLEAN_PROMPT = 'Remove every word, letter, number, sign and logo from this picture. Keep the scene, the buildings, the light, the colours and the composition exactly as they are, and fill in where the lettering was so that the surface looks natural. Do not add anything new.';

export type TextCardPlan = { shot: number; text: string; start: number; duration: number };

/** Cards to draw on the timeline: one per shot that has an app card and a clip. */
export const planTextCards = (shots: Array<TextCardShot & { shot: number }>, spans: Map<number, { start: number; end: number }>): { cards: TextCardPlan[]; noClip: number[] } => {
  const cards: TextCardPlan[] = [];
  const noClip: number[] = [];
  for (const shot of shots) {
    if (!usesAppTextCard(shot)) continue;
    const detected = cardTextOf(shot);
    const span = spans.get(shot.shot);
    if (!detected) continue;
    if (!span) { noClip.push(shot.shot); continue; }
    cards.push({ shot: shot.shot, text: detected.text, start: span.start, duration: Math.max(0.5, Math.round((span.end - span.start) * 100) / 100) });
  }
  return { cards, noClip };
};
