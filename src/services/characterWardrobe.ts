// Wardrobe and age variants as text (APP-271): the short forms the Script Generator writes into 3_Production_Bible.md and 5_Shots.md and the importer
// reads back. Plain functions only (they run under node's test runner).
//
//   outfits           Festival wrap = saffron cotton wrap, brass bracelets | when: the kite scene; Rooftop jacket = a blue quilted jacket
//   ageVariants       Child = 8; Elder = 72
//   outfitSelections  Meera = Festival wrap; Nora = Rooftop jacket          (a shot: who wears which outfit)
//
// Entries are separated by semicolons. An entry that does not fit the form is returned in `skipped`, so one bad entry never loses the rest.

export type OutfitEntry = { name: string; prompt: string; description?: string };
export type AgeEntry = { label: string; age: number };
export type OutfitPick = { character: string; outfit: string };

const pieces = (text: string): string[] => text.split(';').map((part) => part.trim()).filter(Boolean);
const flat = (value: string): string => value.replace(/\s+/g, ' ').trim();

export const parseOutfits = (text: string): { outfits: OutfitEntry[]; skipped: string[] } => {
  const outfits: OutfitEntry[] = [];
  const skipped: string[] = [];
  for (const piece of pieces(text || '')) {
    const at = piece.indexOf('=');
    const name = flat(at > 0 ? piece.slice(0, at) : '');
    const rest = at > 0 ? piece.slice(at + 1) : '';
    const bar = rest.search(/\|\s*when\s*:/i);
    const prompt = flat(bar >= 0 ? rest.slice(0, bar) : rest);
    const description = bar >= 0 ? flat(rest.slice(bar).replace(/^\|\s*when\s*:/i, '')) : '';
    if (!name || !prompt) { skipped.push(piece); continue; }
    if (outfits.some((o) => o.name.toLowerCase() === name.toLowerCase())) { skipped.push(`${piece} (the name is used twice)`); continue; }
    outfits.push(description ? { name, prompt, description } : { name, prompt });
  }
  return { outfits, skipped };
};

export const formatOutfits = (outfits: OutfitEntry[]): string =>
  outfits.map((o) => `${flat(o.name)} = ${flat(o.prompt)}${o.description ? ` | when: ${flat(o.description)}` : ''}`).join('; ');

export const parseAgeVariants = (text: string): { variants: AgeEntry[]; skipped: string[] } => {
  const variants: AgeEntry[] = [];
  const skipped: string[] = [];
  for (const piece of pieces(text || '')) {
    const at = piece.indexOf('=');
    const label = flat(at > 0 ? piece.slice(0, at) : '');
    const age = Number.parseInt(at > 0 ? piece.slice(at + 1) : '', 10);
    if (!label || !Number.isFinite(age) || age < 1 || age > 110) { skipped.push(piece); continue; }
    if (variants.some((v) => v.label.toLowerCase() === label.toLowerCase() || v.age === age)) { skipped.push(`${piece} (the label or the age is used twice)`); continue; }
    variants.push({ label, age });
  }
  return { variants, skipped };
};

export const formatAgeVariants = (variants: AgeEntry[]): string => variants.map((v) => `${flat(v.label)} = ${v.age}`).join('; ');

export const parseOutfitPicks = (text: string): { picks: OutfitPick[]; skipped: string[] } => {
  const picks: OutfitPick[] = [];
  const skipped: string[] = [];
  for (const piece of pieces(text || '')) {
    const at = piece.indexOf('=');
    const character = flat(at > 0 ? piece.slice(0, at) : '');
    const outfit = flat(at > 0 ? piece.slice(at + 1) : '');
    if (!character || !outfit) { skipped.push(piece); continue; }
    if (picks.some((p) => p.character.toLowerCase() === character.toLowerCase())) { skipped.push(`${piece} (the character is named twice)`); continue; }
    picks.push({ character, outfit });
  }
  return { picks, skipped };
};

export const formatOutfitPicks = (picks: OutfitPick[]): string => picks.map((p) => `${flat(p.character)} = ${flat(p.outfit)}`).join('; ');
