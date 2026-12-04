// A shot's "Leave out" (APP-248): what the picture of the shot must not show, written as things ("text, a logo"), not as rules.
// The app adds it to the shot's picture prompt as "Do not include: ...", the same way it does for a prop's own Leave out
// (objectPicturePrompt.ts). Plain functions only; they run under node's test runner.

// A rule written the way people write rules ("no text", "without people") is turned back into the thing, so the line never reads
// "Do not include: no text".
const LEADING_NEGATION = /^(?:do not|don'?t|never|without|avoid|not|no)\s+/i;

/** The things in a leave-out text: split at commas, semicolons and line breaks, a leading "no" or "without" dropped, blanks and repeats removed. */
export const leaveOutItems = (text: string | undefined | null): string[] => {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of String(text ?? '').split(/[,;\n]+/)) {
    const item = part.trim().replace(/[.\s]+$/, '').replace(LEADING_NEGATION, '').trim();
    const key = item.toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
};

/** The line added to a shot's picture prompt; empty when nothing is left out. */
export const leaveOutLine = (text: string | undefined | null): string => {
  const items = leaveOutItems(text);
  return items.length ? `Do not include: ${items.join(', ')}.` : '';
};
