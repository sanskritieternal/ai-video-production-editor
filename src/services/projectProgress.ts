import type { ShotPrompt } from '../types';

export type ProjectProgressState = 'unknown' | 'not-applicable' | 'not-started' | 'in-progress' | 'blocked' | 'complete';

export type ProjectProgressMetric = {
  state: ProjectProgressState;
  percent: number | null;
  completed: number;
  total: number;
  label: string;
  detail: string;
};

export type ProjectDeliveryJob = {
  kind?: string;
  status?: string;
  progress?: number;
  outputPath?: string | null;
  timelineName?: string;
};

export type ProjectProgressSummary = {
  setup: ProjectProgressMetric & {
    checks: Array<{ id: 'provider' | 'references' | 'shot-plan' | 'storyboard'; label: string; complete: boolean; detail: string }>;
  };
  production: ProjectProgressMetric & { framed: number; rendered: number; active: number };
  delivery: ProjectProgressMetric & { completedOutputs: number; failedJobs: number; activeJobs: number };
};

const clampPercent = (value: number) => Math.max(0, Math.min(100, Math.round(value)));
const hasValue = (value?: string | null) => Boolean(value && value.trim());

/** "3 references available. 2 have no image yet, so frames cannot use them." */
export const describeReferences = (withImage: number, withoutImage: number): string => {
  const missing = withoutImage > 0
    ? ` ${withoutImage} ${withoutImage === 1 ? 'has' : 'have'} no image yet, so frames cannot use ${withoutImage === 1 ? 'it' : 'them'}.`
    : '';
  if (withImage > 0) return `${withImage} reference${withImage === 1 ? '' : 's'} available.${missing}`;
  return withoutImage > 0
    ? `${withoutImage} reference${withoutImage === 1 ? ' is' : 's are'} listed but none has an image. Generate or upload the images in Concept.`
    : 'Add at least one visual reference.';
};

export const calculateProjectProgress = (input: {
  hasProvider: boolean;
  referenceCount: number;
  /** Characters, places and props that are listed but have no image yet. */
  referencesWithoutImage?: number;
  shots: Pick<ShotPrompt, 'imageUrl' | 'videoUrl' | 'isGenerating' | 'isFilming'>[];
  timelineClipCount: number;
  deliveryJobs?: ProjectDeliveryJob[];
  timelineName?: string;
}): ProjectProgressSummary => {
  const shots = input.shots || [];
  const planned = shots.length;
  const framed = shots.filter((shot) => hasValue(shot.imageUrl)).length;
  const rendered = shots.filter((shot) => hasValue(shot.videoUrl)).length;
  const active = shots.filter((shot) => Boolean(shot.isGenerating || shot.isFilming)).length;
  const setupChecks: ProjectProgressSummary['setup']['checks'] = [
    { id: 'provider', label: 'Generation route', complete: input.hasProvider, detail: input.hasProvider ? 'At least one generation route is configured.' : 'Configure a generation provider or local route.' },
    { id: 'references', label: 'Visual references', complete: input.referenceCount > 0, detail: describeReferences(input.referenceCount, input.referencesWithoutImage || 0) },
    { id: 'shot-plan', label: 'Shot plan', complete: planned > 0, detail: planned > 0 ? `${planned} planned shot${planned === 1 ? '' : 's'}.` : 'Create the planned shot list.' },
    { id: 'storyboard', label: 'Storyboard coverage', complete: planned > 0 && framed === planned, detail: planned === 0 ? 'No planned shots to frame yet.' : `${framed} of ${planned} planned shots have frames.` },
  ];
  const setupComplete = setupChecks.filter((check) => check.complete).length;
  const setupPercent = clampPercent((setupComplete / setupChecks.length) * 100);

  const production: ProjectProgressSummary['production'] = planned === 0
    ? { state: 'unknown', percent: null, completed: 0, total: 0, label: 'Production not measurable', detail: 'Create a shot plan before production completion can be calculated.', framed, rendered, active }
    : {
      state: rendered === planned ? 'complete' : rendered > 0 || active > 0 ? 'in-progress' : 'not-started',
      percent: clampPercent((rendered / planned) * 100),
      completed: rendered,
      total: planned,
      label: rendered === planned ? 'Production complete' : rendered > 0 || active > 0 ? 'Production in progress' : 'Production not started',
      detail: `${rendered} of ${planned} planned shots have rendered video${active > 0 ? `; ${active} currently active` : ''}.`,
      framed,
      rendered,
      active,
    };

  const matchingJobs = (input.deliveryJobs || []).filter((job) => !input.timelineName || job.timelineName === input.timelineName);
  const finalJobs = matchingJobs.filter((job) => job.kind === 'media' || job.kind === 'sequence');
  const completedOutputs = finalJobs.filter((job) => job.status === 'done' && hasValue(job.outputPath)).length;
  const failedJobs = finalJobs.filter((job) => job.status === 'error' || job.status === 'cancelled').length;
  const activeJobs = finalJobs.filter((job) => job.status === 'pending' || job.status === 'running').length;
  let delivery: ProjectProgressSummary['delivery'];
  if (input.deliveryJobs === undefined) {
    delivery = { state: 'unknown', percent: null, completed: 0, total: 0, label: 'Delivery status unavailable', detail: 'No delivery history was supplied for this project.', completedOutputs, failedJobs, activeJobs };
  } else if (planned === 0 && input.timelineClipCount <= 0) {
    delivery = { state: 'not-applicable', percent: null, completed: 0, total: 0, label: 'Delivery not applicable yet', detail: 'Create a shot plan or timeline before delivery applies.', completedOutputs, failedJobs, activeJobs };
  } else if (input.timelineClipCount <= 0) {
    delivery = { state: 'not-started', percent: 0, completed: 0, total: 1, label: 'Delivery not started', detail: 'Build a timeline before creating the final delivery.', completedOutputs, failedJobs, activeJobs };
  } else if (completedOutputs > 0) {
    delivery = { state: 'complete', percent: 100, completed: 1, total: 1, label: 'Delivery created', detail: `${completedOutputs} final media deliver${completedOutputs === 1 ? 'y' : 'ies'} completed on this device.`, completedOutputs, failedJobs, activeJobs };
  } else if (activeJobs > 0) {
    const progress = Math.max(...finalJobs.filter((job) => job.status === 'pending' || job.status === 'running').map((job) => Number(job.progress) || 0));
    delivery = { state: 'in-progress', percent: clampPercent(progress), completed: 0, total: Math.max(1, finalJobs.length), label: 'Delivery in progress', detail: `${activeJobs} final delivery job${activeJobs === 1 ? '' : 's'} pending or running.`, completedOutputs, failedJobs, activeJobs };
  } else if (failedJobs > 0) {
    delivery = { state: 'blocked', percent: 0, completed: 0, total: Math.max(1, finalJobs.length), label: 'Delivery needs attention', detail: `${failedJobs} final delivery ${failedJobs === 1 ? 'job failed or was cancelled' : 'jobs failed or were cancelled'}.`, completedOutputs, failedJobs, activeJobs };
  } else {
    delivery = { state: 'not-started', percent: 0, completed: 0, total: 1, label: 'Delivery not started', detail: 'The timeline exists, but no final media delivery has completed.', completedOutputs, failedJobs, activeJobs };
  }

  return {
    setup: {
      state: setupComplete === setupChecks.length ? 'complete' : setupComplete > 0 ? 'in-progress' : 'not-started',
      percent: setupPercent,
      completed: setupComplete,
      total: setupChecks.length,
      label: setupComplete === setupChecks.length ? 'Setup ready' : 'Setup in progress',
      detail: `${setupComplete} of ${setupChecks.length} setup requirements are complete.`,
      checks: setupChecks,
    },
    production,
    delivery,
  };
};
