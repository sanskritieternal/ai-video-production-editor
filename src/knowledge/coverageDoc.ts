/** The text of docs/CINEMATIC_KNOWLEDGE_COVERAGE.md, built from the registry (see scripts/generate-knowledge-coverage.mjs). */
import { CONFLICT_RULES, KNOWLEDGE, KNOWLEDGE_KINDS, knowledgeSummary, type KnowledgeKind } from './registry.ts';

/** How each kind reaches the shot tools today. Checked by coverageDoc.test.ts against the source, so it cannot drift. */
export const KIND_USE: Record<KnowledgeKind, { director: boolean; conflicts: boolean; promptFromRegistry: boolean; note: string }> = {
  shotType: { director: true, conflicts: true, promptFromRegistry: false, note: 'Its prompt phrase still comes from the editor\'s own shot-type list.' },
  lighting: { director: true, conflicts: true, promptFromRegistry: false, note: 'Its prompt phrase still comes from the editor\'s own lighting list.' },
  camera: { director: false, conflicts: false, promptFromRegistry: false, note: 'Camera bodies are set per shot or per project; no rule uses them yet.' },
  lens: { director: false, conflicts: true, promptFromRegistry: false, note: 'Lens presets add their own prompt; a typed focal length (focalLengthMm) is used when none is chosen.' },
  movement: { director: false, conflicts: true, promptFromRegistry: true, note: 'The Director maps a few words to a preset (directorMovementFields).' },
  composition: { director: true, conflicts: true, promptFromRegistry: true, note: 'New in Release 2. Reaches the storyboard picture prompt.' },
  weather: { director: true, conflicts: true, promptFromRegistry: true, note: 'New in Release 2. Reaches the storyboard picture prompt.' },
  eyeline: { director: false, conflicts: true, promptFromRegistry: true, note: 'New in Release 3. Where the subject looks; reaches the picture prompt.' },
  screenSide: { director: false, conflicts: true, promptFromRegistry: true, note: 'New in Release 3. Which side of the frame the subject is on; reaches the picture prompt.' },
};

const yes = (value: boolean) => (value ? 'yes' : 'no');

export const buildKnowledgeCoverageMarkdown = (): string => {
  const summary = knowledgeSummary();
  const lines: string[] = [
    '# Cinematic knowledge coverage',
    '',
    'Generated from `src/knowledge/registry.ts` by `node scripts/generate-knowledge-coverage.mjs`; do not edit by hand. A test fails when this file is out of date.',
    '',
    '## What each kind does today',
    '',
    '| Kind | Entries | With a prompt phrase | In the Director\'s vocabulary | Used by conflict rules | Prompt phrase from the registry | Note |',
    '|---|---|---|---|---|---|---|',
    ...summary.map((row) => `| ${row.kind} | ${row.count} | ${row.withPrompt} | ${yes(KIND_USE[row.kind].director)} | ${yes(KIND_USE[row.kind].conflicts)} | ${yes(KIND_USE[row.kind].promptFromRegistry)} | ${KIND_USE[row.kind].note} |`),
    '',
    '## Conflict rules',
    '',
    '| Rule | Severity | Between | Why |',
    '|---|---|---|---|',
    ...CONFLICT_RULES.map((rule) => `| ${rule.id} | ${rule.severity} | ${rule.when.map(([kind, ids]) => `${kind}: ${ids.join(' / ')}`).join(' + ')} | ${rule.message} |`),
    '',
    '## Ids',
    '',
    ...KNOWLEDGE_KINDS.flatMap((kind) => [`### ${kind} (${KNOWLEDGE[kind].length})`, '', KNOWLEDGE[kind].map((entry) => `\`${entry.id}\``).join(', '), '']),
  ];
  return `${lines.join('\n').replace(/\n+$/, '')}\n`;
};
