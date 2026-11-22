// Comment lines of a script: a line that starts with "//" is a note for whoever writes the script ("// slower here, she is crying"). It is not
// spoken, not shown in captions, not a clip, not translated and not counted as words; the lines around it are unchanged. Only a whole line
// is a comment: "https://example.com" and "Ravi: see //note" are text. Pure code with no imports, shared by the script parser, the speaker
// lines, the clip splitter and the pages.

/** True for a line that starts (after any spaces) with "//". */
export const isCommentLine = (line: string): boolean => /^[ \t]*\/\//.test(String(line ?? ''));

/** The text without its comment lines and the line break after each; every other line is exactly as it was. */
export const stripComments = (text: string): string => {
  const value = String(text ?? '');
  if (!value.includes('//')) return value;
  const parts = value.split(/(\r\n?|\n)/);
  let out = '';
  for (let i = 0; i < parts.length; i += 2) {
    if (isCommentLine(parts[i])) continue;
    out += parts[i] + (parts[i + 1] ?? '');
  }
  return out;
};

/** How many lines of the text are comments. */
export const countComments = (text: string): number => String(text ?? '').split(/\r\n?|\n/).filter(isCommentLine).length;
