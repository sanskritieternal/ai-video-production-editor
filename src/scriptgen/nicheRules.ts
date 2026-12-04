// A niche's bible rules, per section of the production bible (APP-252, mockup 10a). The niche stores them as one list of lines;
// a line starts with the section it is about, the way the generator's niche files write them: "§4 Universe: ...", "§7 Characters: ...",
// "§7 Characters and §8 Props: ...". A line with no section (or with a number the bible does not have) is for every part.
// The Library editor shows one box per section and the bible step sends each AI part only the lines that are about it.
// Pure functions, so they run under node's test runner.

export type BiblePart = 'world' | 'places' | 'characters' | 'props';

export type BibleRuleSection = {
  /** The section number in the generator's production bible (the headings of 3_Production_Bible.md). */
  number: number;
  /** The name written after the number in a rule ("§4 Universe"), the way the niche files write it. */
  label: string;
  /** The AI part of the bible step that writes this section. */
  part: BiblePart;
};

export const BIBLE_RULE_SECTIONS: BibleRuleSection[] = [
  { number: 3, label: 'Project basics', part: 'world' },
  { number: 4, label: 'Universe', part: 'world' },
  { number: 5, label: 'Map and factions', part: 'world' },
  { number: 6, label: 'Places', part: 'places' },
  { number: 7, label: 'Characters', part: 'characters' },
  { number: 8, label: 'Props', part: 'props' },
  { number: 9, label: 'Look', part: 'world' },
  { number: 10, label: 'Creative DNA', part: 'world' },
];

const KNOWN = new Set(BIBLE_RULE_SECTIONS.map((section) => section.number));
const labelOf = (number: number): string => BIBLE_RULE_SECTIONS.find((section) => section.number === number)?.label ?? '';

/** The text before the first colon when the line starts with a section mark ("§7 Characters and §8 Props"), else ''. */
const prefixOf = (line: string): string => {
  const text = line.trim();
  if (!text.startsWith('§')) return '';
  const colon = text.indexOf(':');
  return colon > 0 && colon <= 90 ? text.slice(0, colon) : '';
};

/** The section numbers a rule names in its prefix, every number the bible step knows (3 to 10), lowest first. Empty: the rule is for every part. */
export const ruleSections = (line: string): number[] =>
  [...new Set([...prefixOf(line).matchAll(/§\s*(\d+)/g)].map((match) => Number(match[1])).filter((number) => KNOWN.has(number)))].sort((a, b) => a - b);

/** The text of a rule without its section prefix when the prefix names just this section; otherwise the line as written. */
export const ruleText = (line: string, section: number): string => {
  const sections = ruleSections(line);
  if (sections.length === 1 && sections[0] === section) return line.trim().slice(line.trim().indexOf(':') + 1).trim();
  return line.trim();
};

/** A rule for one section: its text with the section prefix. A line that already starts with a section mark is kept as written. */
export const makeRule = (section: number, text: string): string => {
  const body = text.trim();
  if (!body) return '';
  return body.startsWith('§') ? body : `§${section} ${labelOf(section)}: ${body}`;
};

export type BibleRuleGroups = {
  /** Rules for every part of the bible. */
  general: string[];
  /** Rules by their lowest section number (a rule for several sections sits under the lowest). */
  bySection: Record<number, string[]>;
};

export const splitBibleRules = (lines: string[]): BibleRuleGroups => {
  const groups: BibleRuleGroups = { general: [], bySection: Object.fromEntries(BIBLE_RULE_SECTIONS.map((section) => [section.number, [] as string[]])) };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const sections = ruleSections(line);
    if (sections.length === 0) groups.general.push(line);
    else groups.bySection[sections[0]].push(line);
  }
  return groups;
};

/** The list the niche stores: the general rules first, then each section in order. Blank lines are left out. */
export const joinBibleRules = (groups: BibleRuleGroups): string[] => [
  ...groups.general.map((line) => line.trim()).filter(Boolean),
  ...BIBLE_RULE_SECTIONS.flatMap((section) => (groups.bySection[section.number] ?? []).map((line) => line.trim()).filter(Boolean)),
];

/** The niche's list after the box of one section was edited: `boxLines` are what the box shows (rules without their prefix, or lines that carry their own). */
export const withSectionRules = (lines: string[], section: number, boxLines: string[]): string[] => {
  const groups = splitBibleRules(lines);
  groups.bySection[section] = boxLines.map((line) => makeRule(section, line)).filter(Boolean);
  return joinBibleRules(groups);
};

/** The niche's list after the box of the general rules was edited. */
export const withGeneralRules = (lines: string[], boxLines: string[]): string[] => {
  const groups = splitBibleRules(lines);
  groups.general = boxLines.map((line) => line.trim()).filter(Boolean);
  return joinBibleRules(groups);
};

/** What one AI part of the bible step is told: the rules about its sections (as written, with their prefix) and the rules for every part. */
export const bibleRulesForPart = (lines: string[], part: BiblePart): string[] => {
  const mine = new Set(BIBLE_RULE_SECTIONS.filter((section) => section.part === part).map((section) => section.number));
  return lines.map((line) => line.trim()).filter((line) => {
    if (!line) return false;
    const sections = ruleSections(line);
    return sections.length === 0 || sections.some((number) => mine.has(number));
  });
};
