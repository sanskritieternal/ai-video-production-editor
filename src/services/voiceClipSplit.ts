// How the Voice page cuts a text into clips: the whole text, one per paragraph, or one per line. Comment lines (starting with //) are notes for the
// writer and are never clips. Pure code (no browser, no app state), so it runs under node's test runner; voiceStudio.ts re-exports it.
import { stripComments } from './voiceComment.ts';

export type ClipSplit = 'single' | 'paragraphs' | 'lines';

/** Clips to make: the whole text, one per paragraph, or one per line. */
export const splitIntoClips = (text: string, mode: ClipSplit): string[] => {
  const clean = stripComments(String(text || '').replace(/\r\n?/g, '\n')).trim();
  if (!clean) return [];
  if (mode === 'single') return [clean];
  if (mode === 'lines') return clean.split('\n').map((line) => line.trim()).filter(Boolean);
  return clean.split(/\n\s*\n/).map((block) => block.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
};
