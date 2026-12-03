// The optional film look of a project (APP-239): section "9a. Film look (optional)" of 3_Production_Bible.md, inside section 9, and the
// per-shot key filmLookOverride. The generator writes these only when the brief asks for a film look; an absent block is correct and
// is never a finding. A value the app's importer cannot read is a WARNING here, worded as the importer words it, because the importer
// leaves that part out. The reading is the importer's own (src/services/filmLookPackage.ts), so the checker and the importer cannot
// disagree; tools/check_project.py has the same rules in Python (check_film_look) and a copy of the film look names.
import { FILM_LOOK_PACKAGE_KEYS, parseFilmLookFields, parseFilmLookOverrideText } from '../../services/filmLookPackage.ts';
import { splitLines } from './py.ts';
import { kvDict, section } from './text.ts';

const EMPTY = /^(none|n\/a|null|nil|-|—|–)?$/i;

/** The text of each fenced block of a section, in order (an unclosed block at the end is dropped, as the importer drops it). */
export const fencedBlockTexts = (text: string): string[] => {
  const blocks: string[] = [];
  let current: string[] | null = null;
  for (const line of splitLines(text)) {
    if (line.trim().startsWith('```')) {
      if (current) { blocks.push(current.join('\n')); current = null; } else current = [];
      continue;
    }
    if (current) current.push(line);
  }
  return blocks;
};

/** The warnings for the film look keys of section 9 (the first block, and the optional 9a block that follows it, whose filled key wins). */
export const filmLookWarnings = (bible: string): string[] => {
  const look = section(bible, '9. Project-wide look');
  if (look === null) return [];
  const blocks = fencedBlockTexts(look);
  const first = blocks.length ? kvDict(blocks[0]) : new Map<string, string>();
  const later = blocks.slice(1).map((block) => kvDict(block));
  const value = (key: string): string | undefined => {
    for (const block of [...later].reverse()) { const found = block.get(key); if (found) return found; }
    return first.get(key);
  };
  const { warnings } = parseFilmLookFields(Object.fromEntries(FILM_LOOK_PACKAGE_KEYS.map((key) => [key, value(key)])));
  return warnings.map((warning) => `3_Production_Bible.md §9a: ${warning.replace(/^Project look: /, '')}`);
};

/** The warning for a shot's filmLookOverride line, or null when it is blank, a placeholder word or a form the importer understands. */
export const filmOverrideWarning = (label: string, value: string): string | null => {
  const written = value.trim();
  if (EMPTY.test(written)) return null;
  if (parseFilmLookOverrideText(written) !== undefined) return null;
  return `${label}: filmLookOverride "${written}" was not understood. Write "off" or "strength 90", with a reason after a bar: "off | flashback".`;
};
