// APP-245 (mockup 00): the status line at the foot of the four Script Generator pages. It says what the Library holds, where the runs
// stand and who answers the AI steps. Plain functions only (they run under node's test runner); the page reads the values and calls them.
import { routeFor } from './aiRoute.ts';
import { RUN_STATE_WORDS, runState, type RunState } from './runList.ts';
import type { Run, ScriptGenSettings } from './types.ts';

export type StatusInput = {
  niches: number;
  structures: number;
  styles: number;
  music: number;
  extras: number;
  runs: Array<Pick<Run, 'approved'>>;
  settings: Partial<Pick<ScriptGenSettings, 'aiRoute'>> | null | undefined;
  /** What the app's text model is ("Gemini API · Studio Gemini model · API") and whether it can be used now. */
  model: { description: string; available: boolean; reason?: string };
};

export type StatusSegment = { key: 'library' | 'runs' | 'ai'; label: string; text: string; /** True when the segment tells you something is not ready. */ warn: boolean };

/** "1 niche", "27 niches". */
export const plural = (count: number, one: string, many = `${one}s`): string => `${count} ${count === 1 ? one : many}`;

/** What the Library holds. An empty Library says so, because the Wizard then has nothing to offer until it is filled. */
export const libraryText = (counts: Pick<StatusInput, 'niches' | 'structures' | 'styles' | 'music' | 'extras'>): string => {
  const total = counts.niches + counts.structures + counts.styles + counts.music + counts.extras;
  if (total === 0) return 'empty (import the old folder on Generator settings, or add a niche)';
  return [plural(counts.niches, 'niche'), plural(counts.structures, 'structure'), plural(counts.styles, 'visual style'), plural(counts.music, 'music style'), plural(counts.extras, 'extra')].join(', ');
};

/** "no runs yet", or "6 runs: 1 draft, 5 imported" (only the states that have a run). */
export const runsText = (runs: Array<Pick<Run, 'approved'>>): string => {
  if (runs.length === 0) return 'no runs yet';
  const tally: Record<RunState, number> = { draft: 0, working: 0, package: 0, imported: 0 };
  for (const run of runs) tally[runState(run)] += 1;
  const parts = (Object.keys(RUN_STATE_WORDS) as RunState[]).filter((key) => tally[key] > 0).map((key) => `${tally[key]} ${RUN_STATE_WORDS[key]}`);
  return `${plural(runs.length, 'run')}: ${parts.join(', ')}`;
};

/** The description of the text model without its last part, the kind of connection ("Gemini API · Studio Gemini model · API" gives "Gemini API · Studio Gemini model"). */
export const modelText = (description: string): string => {
  const parts = description.split(' · ').map((part) => part.trim()).filter(Boolean);
  return (parts.length >= 3 ? parts.slice(0, -1) : parts).join(' · ');
};

/** Who answers the AI steps. The app model says when it is not ready (no key, no agent); the agent route has nothing to check here. */
export const aiText = (settings: StatusInput['settings'], model: StatusInput['model']): { text: string; warn: boolean } => {
  if (routeFor(settings) === 'mcp') return { text: 'MCP agent (a connected agent answers; nothing is approved without you)', warn: false };
  const name = modelText(model.description);
  return model.available
    ? { text: `App model${name ? ` (${name})` : ''}`, warn: false }
    : { text: `App model${name ? ` (${name})` : ''}, not ready: ${model.reason || 'choose a model in Settings'}`, warn: true };
};

export const statusSegments = (input: StatusInput): StatusSegment[] => {
  const ai = aiText(input.settings, input.model);
  return [
    { key: 'library', label: 'Library', text: libraryText(input), warn: false },
    { key: 'runs', label: 'Runs', text: runsText(input.runs), warn: false },
    { key: 'ai', label: 'AI route', text: ai.text, warn: ai.warn },
  ];
};

/** The whole line as plain text (for a tooltip, a test or a copy). */
export const statusLineText = (segments: StatusSegment[]): string => segments.map((segment) => `${segment.label}: ${segment.text}`).join(' · ');
