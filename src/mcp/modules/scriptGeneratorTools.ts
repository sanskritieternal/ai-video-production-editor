/**
 * Agent tools for the Script Generator (the "MCP agent" choice in its settings): a connected agent does the AI steps of the wizard
 * instead of the app's own text model. The agent reads a run and the exact question the app would have asked (script_generator_get_run),
 * answers it (script_generator_submit_step), and the answer goes through the app's own validation and merge, so it is cut down the
 * same way a model's answer is. The agent never writes files; the run is saved in the Script Generator's own store and the open
 * wizard picks it up when the user presses Check.
 */
import { registerStudioToolModule, str, type StudioTool } from '../toolModules.ts';
import { createServiceLoader } from '../serviceLoader.ts';
import {
  APPROVE_TARGETS, STEP_IDS_HELP, approveStep, nextAction, parseStepId, progressOf, promptForStep, stepId, submitStep,
  type AgentLibrary, type Issue,
} from '../../scriptgen/agentRoute.ts';
import { briefIssues, briefToText } from '../../scriptgen/brief.ts';
import { bibleTextOf, shotsToText } from '../../scriptgen/shots.ts';
import { customFiles } from '../../scriptgen/extraBuilder.ts';
import { youtubeToText } from '../../scriptgen/extras.ts';
import { researchOf, researchToText } from '../../scriptgen/research.ts';
import { scriptToText } from '../../scriptgen/script.ts';
import { stepLabel } from '../../scriptgen/runList.ts';
import type { ScriptGenStore } from '../../scriptgen/store.ts';
import type { ExtraDefinition, Run } from '../../scriptgen/types.ts';

type Host = { store: ScriptGenStore; changed: () => void };

/** The Script Generator's store in this window (tests swap it for a store in memory). */
export const scriptGenHost = createServiceLoader<Host>(async () => {
  const library = await import('../../workspaces/script-generator/useLibrary.ts');
  const seed = await import('../../scriptgen/seed.ts');
  const store = library.getScriptGenStore();
  try { await seed.seedLibraryIfEmpty(store); } catch { /* an empty Library still works for a run that has its own snapshots */ }
  return { store, changed: library.notifyLibraryChanged };
});

const loadLibrary = async (store: ScriptGenStore): Promise<AgentLibrary> => {
  const [niches, structures, styles, extras, settings] = await Promise.all([store.niches.list(), store.structures.list(), store.styles.list(), store.extras.list(), store.getSettings()]);
  return { niches, structures, styles, extras, settings };
};

const loadRun = async (store: ScriptGenStore, args: Record<string, unknown>): Promise<Run> => {
  const id = str(args, 'runId');
  const run = await store.runs.get(id);
  if (!run) throw new Error(`There is no run "${id}". Use script_generator_list_runs.`);
  return run;
};

const modeOf = (args: Record<string, unknown>) => (args.mode === 'redo' ? 'redo' : 'fill') as 'fill' | 'redo';
const issueLines = (issues: Issue[]) => ({ errors: issues.filter((i) => i.level === 'error').map((i) => i.text), warnings: issues.filter((i) => i.level === 'warning').map((i) => i.text) });

const RULES = [
  'Answer with one JSON object that follows `schema` (the same one the app gives its own model). Send it as `answer` to script_generator_submit_step with the same `step`.',
  'The app checks the answer like a model\'s: it keeps what is valid and lists what it left out in `ignored`. Read `ignored` and `issues` in the reply and send a corrected answer if something important was dropped.',
  'A chapter, a shot list or a section is replaced by the answer, so send the whole of it in one answer.',
  'Do not invent sources: a research link is stored unchecked and the user opens each one before approving.',
  'Approval (script_generator_approve_step) is the user\'s decision in the wizard; use it only when the user asked you to.',
];

/** The text a person reads before approving the step. */
const textOf = (run: Run, target: string, aliases?: Record<string, string>, extras: readonly ExtraDefinition[] = []): string => {
  switch (target) {
    case 'brief': return briefToText(run.brief, run.defaulted);
    case 'research': return researchToText(researchOf(run), run.name);
    case 'bible': return bibleTextOf(run);
    case 'script': return scriptToText(run);
    case 'shots': return shotsToText(run, aliases);
    case 'extras': return [run.extras?.youtube ? youtubeToText(run) : '', ...customFiles(run, extras).map((file) => `${file.name}\n${file.text}`)].filter(Boolean).join('\n\n');
    default: return '';
  }
};

export const SCRIPT_GENERATOR_TOOLS: StudioTool[] = [
  {
    name: 'script_generator_list_runs',
    description: 'List the Script Generator runs (id, name, topic, how far each one is). Use the id with script_generator_get_run.',
    parameters: { type: 'object', properties: {} },
    handler: async () => {
      const { store } = await scriptGenHost.get();
      const runs = await store.runs.list();
      return { count: runs.length, runs: runs.map((run) => ({ runId: run.id, name: run.name, topic: run.topic, reached: stepLabel(run.approved, run.script?.approved), approvedSteps: run.approved, updatedAt: run.updatedAt })) };
    },
  },
  {
    name: 'script_generator_get_run',
    description: `Read one Script Generator run and what to do next. Returns the brief, the steps approved, the next action and, for a step that needs an answer, the exact PROMPT the app would send to its own model plus the JSON SCHEMA of the answer. Pass step to get the prompt of a specific step (${STEP_IDS_HELP}); without it the next unfinished step is used. When the next action is an approval it returns the text to read and the checker's issues instead.`,
    parameters: {
      type: 'object',
      properties: {
        runId: { type: 'string', description: 'From script_generator_list_runs.' },
        step: { type: 'string', description: `Optional. ${STEP_IDS_HELP}.` },
        mode: { type: 'string', enum: ['fill', 'redo'], description: 'Brief only: fill asks for empty or default fields (default), redo asks for every field the model may fill.' },
      },
      required: ['runId'],
    },
    handler: async (args) => {
      const { store } = await scriptGenHost.get();
      const run = await loadRun(store, args);
      const library = await loadLibrary(store);
      const next = nextAction(run, library.extras);
      const base = {
        runId: run.id, name: run.name, topic: run.topic, brief: run.brief, progress: progressOf(run), next,
        briefIssues: issueLines(briefIssues(run.brief, { niches: library.niches, structures: library.structures, frameRules: library.settings.frameRules })),
        aiRoute: library.settings.aiRoute === 'mcp' ? 'mcp' : 'app',
        rules: RULES,
      };
      const wanted = typeof args.step === 'string' && args.step.trim() ? parseStepId(args.step) : null;
      if (!wanted && next.action !== 'draft') {
        const target = next.action === 'approve' ? next.target : '';
        return { ...base, ...(target ? { text: textOf(run, target, library.settings.presetAliases, library.extras), approveWith: { target } } : {}) };
      }
      const ref = wanted ?? parseStepId((next as { step: string }).step);
      try {
        const prompt = await promptForStep(run, ref, library, modeOf(args));
        return { ...base, step: prompt.step, prompt: prompt.prompt, schema: prompt.schema, submitWith: { step: prompt.step } };
      } catch (error) {
        return { ...base, step: stepId(ref), notReady: error instanceof Error ? error.message : String(error) };
      }
    },
  },
  {
    name: 'script_generator_submit_step',
    description: `Give the answer to one AI step of a run. The answer goes through the same checks and merge the app uses on its own model's answer, then the run is saved (the wizard shows it after the user presses Check). Returns what was applied, \`ignored\` (what the app left out and why) and the checker's issues for that step. Steps: ${STEP_IDS_HELP}. Refused when the step is approved and locked or an earlier step is not approved.`,
    writes: true,
    parameters: {
      type: 'object',
      properties: {
        runId: { type: 'string' },
        step: { type: 'string', description: STEP_IDS_HELP },
        answer: { type: 'object', description: 'The JSON the schema from script_generator_get_run asks for.' },
        mode: { type: 'string', enum: ['fill', 'redo'], description: 'Brief only, as in script_generator_get_run.' },
      },
      required: ['runId', 'step', 'answer'],
    },
    handler: async (args) => {
      const { store, changed } = await scriptGenHost.get();
      const run = await loadRun(store, args);
      const library = await loadLibrary(store);
      const ref = parseStepId(str(args, 'step'));
      const result = await submitStep(run, ref, args.answer, library, modeOf(args));
      await store.runs.put(result.run);
      changed();
      const issues = issueLines(result.issues);
      return {
        saved: true, runId: run.id, step: stepId(ref), ...(result.applied ? { applied: result.applied } : {}), ignored: result.ignored, issues,
        next: nextAction(result.run, library.extras),
        note: issues.errors.length ? 'The step has errors; fix them with another submit before it can be approved.' : 'Saved. Read the warnings and `ignored`, then continue with `next`.',
      };
    },
  },
  {
    name: 'script_generator_approve_step',
    description: `Approve a step the way the wizard's Approve button does, with the same checks (an error left in the step refuses it). Targets: ${APPROVE_TARGETS.join(', ')}. Approving the brief freezes its niche, structure and look. Only when the user asked you to approve; they can reopen a step in the wizard.`,
    writes: true,
    parameters: {
      type: 'object',
      properties: { runId: { type: 'string' }, step: { type: 'string', enum: [...APPROVE_TARGETS] } },
      required: ['runId', 'step'],
    },
    handler: async (args) => {
      const { store, changed } = await scriptGenHost.get();
      const run = await loadRun(store, args);
      const library = await loadLibrary(store);
      if (typeof args.step !== 'string' || !args.step.trim()) throw new Error(`step must be one of the names: ${APPROVE_TARGETS.join(', ')} (a text, not a number).`);
      const result = approveStep(run, args.step.trim().toLowerCase(), library);
      await store.runs.put(result.run);
      changed();
      return { saved: true, runId: run.id, approved: result.run.approved, warnings: result.warnings, next: nextAction(result.run, library.extras) };
    },
  },
];

registerStudioToolModule({ id: 'script-generator', label: 'Script Generator (agent route)', tools: SCRIPT_GENERATOR_TOOLS });
