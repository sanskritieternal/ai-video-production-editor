// The checker for a generated project. The same rules as check_project.py (see qa-reports/6_SCRIPT_GENERATOR_CHECKER.md), reading the
// structures and niche names from the Library instead of the generator folder.
import type { Niche, ScriptGenSettings, Structure } from '../types.ts';
import type { CheckContext } from './core.ts';

export { checkProject } from './core.ts';
export type { CheckContext, CheckResult, ProjectFiles } from './core.ts';

/** The context the checker needs, taken from what the Library holds. */
export const contextFromLibrary = (library: { niches: Pick<Niche, 'id'>[]; structures: Pick<Structure, 'id' | 'beats'>[]; settings: Pick<ScriptGenSettings, 'frameRules'> & Partial<Pick<ScriptGenSettings, 'presetAliases'>> }): CheckContext => ({
  nicheIds: library.niches.map((niche) => niche.id),
  structures: library.structures.map((structure) => ({ id: structure.id, beats: structure.beats })),
  frameMinSeconds: library.settings.frameRules.minSeconds,
  presetAliases: library.settings.presetAliases ?? {},
});

/** The one-line summary the Python checker printed for a project. */
export const summaryLine = (name: string, result: { shots: number; scenes: number; errors: unknown[]; warnings: unknown[] }): string =>
  `${name}: ${result.shots} shots in ${result.scenes} scenes — ${result.errors.length} errors, ${result.warnings.length} warnings`;
