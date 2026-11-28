/**
 * Relationships between characters (APP-149, part 2; Character Sheet Master Framework, section 14).
 * A character lists who they are related to, the kind of relationship and a short note. The list is read when a shot
 * holds two characters that are related, so the continuity review and the video prompt know how they should behave
 * toward each other (a mentor and a student stand differently from two rivals).
 */

export type CharacterRelationship = {
  id: string;
  /** The other character, by the name used in the project. */
  withName: string;
  /** The kind of relationship, usually one of RELATIONSHIP_KINDS but free text is allowed. */
  kind: string;
  note?: string;
};

/** The relationship types of the framework (section 14.1), without "Other" (the kind is free text). */
export const RELATIONSHIP_KINDS = [
  'Father', 'Mother', 'Sibling', 'Family', 'Friend', 'Best friend', 'Mentor', 'Guru', 'Teacher', 'Student',
  'Partner', 'Spouse', 'Child', 'Rival', 'Enemy', 'Ally', 'Follower', 'Community',
] as const;

type NamedReference = { type: string; name: string; relationships?: CharacterRelationship[] };

const fold = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '');

/** One relationship as a line of text: "Bolt: best friend (rides on her shoulder)". */
export const formatRelationship = (relationship: Pick<CharacterRelationship, 'withName' | 'kind' | 'note'>): string => {
  const kind = relationship.kind.trim();
  const note = (relationship.note || '').trim();
  return `${relationship.withName.trim()}: ${kind}${note ? ` (${note})` : ''}`;
};

/** The list as one text, entries separated by semicolons (the form the production bible uses). */
export const formatRelationshipList = (relationships: ReadonlyArray<Pick<CharacterRelationship, 'withName' | 'kind' | 'note'>> | undefined): string =>
  (relationships || []).filter((entry) => entry.withName.trim() && entry.kind.trim()).map(formatRelationship).join('; ');

/**
 * The text form back into entries: "Bolt: best friend (rides on her shoulder); Mother Sparrow: ally".
 * An entry without a name or without a kind is skipped and reported, never guessed.
 */
export const parseRelationshipList = (text: string | undefined | null, makeId: () => string): { relationships: CharacterRelationship[]; skipped: string[] } => {
  const relationships: CharacterRelationship[] = [];
  const skipped: string[] = [];
  for (const raw of String(text || '').split(';')) {
    const entry = raw.trim();
    if (!entry) continue;
    const colon = entry.indexOf(':');
    if (colon <= 0) { skipped.push(entry); continue; }
    const withName = entry.slice(0, colon).trim();
    let rest = entry.slice(colon + 1).trim();
    let note = '';
    const paren = rest.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
    if (paren) { rest = paren[1].trim(); note = paren[2].trim(); }
    if (!withName || !rest) { skipped.push(entry); continue; }
    relationships.push({ id: makeId(), withName, kind: rest, ...(note ? { note } : {}) });
  }
  return { relationships, skipped };
};

/** The kind written in the project's own words, matched loosely to the framework's list so "best-friend" reads as "Best friend". */
export const normalizeRelationshipKind = (kind: string): string => {
  const written = kind.trim();
  const found = RELATIONSHIP_KINDS.find((known) => fold(known) === fold(written));
  return found || written;
};

/**
 * What the shot's characters mean to each other, as short lines for a prompt. Only pairs that are both in the shot are
 * listed. Each line comes from whoever wrote it; when both wrote one about the other, both lines are kept (they may
 * differ: a student's view of a teacher is not the teacher's view of the student).
 */
export const relationshipLinesForShot = (characterNames: ReadonlyArray<string>, references: ReadonlyArray<NamedReference>): string[] => {
  const inShot = new Map<string, string>();
  for (const name of characterNames) { const key = fold(name); if (key && !inShot.has(key)) inShot.set(key, name.trim()); }
  if (inShot.size < 2) return [];
  const lines: string[] = [];
  const seen = new Set<string>();
  // Each character is named as the project names it, whatever case the shot or another character used.
  const canonical = new Map<string, string>(references.filter((reference) => reference.type === 'character').map((reference) => [fold(reference.name), reference.name.trim()] as const));
  for (const reference of references) {
    if (reference.type !== 'character') continue;
    const ownerKey = fold(reference.name);
    if (!inShot.has(ownerKey)) continue;
    for (const relationship of reference.relationships || []) {
      const otherKey = fold(relationship.withName);
      if (!otherKey || otherKey === ownerKey || !inShot.has(otherKey) || !relationship.kind.trim()) continue;
      const line = `${reference.name.trim()} to ${canonical.get(otherKey) || relationship.withName.trim()}: ${relationship.kind.trim()}${relationship.note?.trim() ? ` (${relationship.note.trim()})` : ''}`;
      if (!seen.has(line.toLowerCase())) { seen.add(line.toLowerCase()); lines.push(line); }
    }
  }
  return lines;
};

/** Names in a list that match no character of the project (a typo, or a character not added yet). */
export const unknownRelationshipNames = (relationships: ReadonlyArray<CharacterRelationship> | undefined, references: ReadonlyArray<NamedReference>): string[] => {
  const known = new Set(references.filter((reference) => reference.type === 'character').map((reference) => fold(reference.name)));
  const unknown = new Map<string, string>();
  for (const entry of relationships || []) {
    const name = entry.withName.trim();
    if (name && !known.has(fold(name)) && !unknown.has(fold(name))) unknown.set(fold(name), name);
  }
  return Array.from(unknown.values());
};
