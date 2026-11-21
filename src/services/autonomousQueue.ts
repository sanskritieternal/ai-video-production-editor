// Autonomous run across several projects.
//
// The editor has one project open at a time, so projects run one after another. A project that
// still fails after its retries is parked as "needs-you" with the reason, and the queue moves on
// to the next project instead of stopping. A fatal error (no credits, bad API key) would hit every
// project, so that one pauses the whole queue. Pause lets the project in progress finish its
// current step and then holds the queue; the state is plain data so the page can show it and
// keep a checkpoint.

export type AutonomousProjectStatus = 'queued' | 'running' | 'needs-you' | 'done';

export type AutonomousProjectState = {
  path: string;
  status: AutonomousProjectStatus;
  attempts: number;
  /** Why the project is parked, or the last error seen. */
  error?: string;
};

export type AutonomousQueueStatus = 'idle' | 'running' | 'pausing' | 'paused' | 'stopped' | 'finished';

export type AutonomousQueueSnapshot = {
  status: AutonomousQueueStatus;
  projects: AutonomousProjectState[];
  /** Why the whole queue paused by itself, when it did. */
  pauseReason?: string;
};

export type AutonomousProjectResult = boolean | { ok: boolean; error?: string; fatal?: boolean };

export type AutonomousQueueOptions = {
  paths: string[];
  /** Runs one project from import to its last generation. Must resolve, not throw, for expected failures. */
  runProject: (path: string, info: { attempt: number }) => Promise<AutonomousProjectResult>;
  onChange?: (snapshot: AutonomousQueueSnapshot) => void;
  /** Extra tries after the first one before a project is parked (default 2). */
  retries?: number;
  /** Carried over when a checkpoint is resumed. */
  initial?: AutonomousProjectState[];
};

export type AutonomousQueue = {
  start: () => Promise<AutonomousQueueSnapshot>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  /** Put a parked project back in the queue after you fixed what stopped it. */
  retryProject: (path: string) => void;
  addProject: (path: string) => boolean;
  snapshot: () => AutonomousQueueSnapshot;
};

export const DEFAULT_PROJECT_RETRIES = 2;

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

export const createAutonomousQueue = (options: AutonomousQueueOptions): AutonomousQueue => {
  const retries = Math.max(0, Math.floor(options.retries ?? DEFAULT_PROJECT_RETRIES));
  const projects: AutonomousProjectState[] = options.initial?.length
    ? options.initial.map((item) => ({ ...item, status: item.status === 'running' ? 'queued' : item.status }))
    : [...new Set(options.paths)].map((path) => ({ path, status: 'queued' as const, attempts: 0 }));
  let status: AutonomousQueueStatus = 'idle';
  let pauseReason: string | undefined;

  const snapshot = (): AutonomousQueueSnapshot => ({
    status,
    projects: projects.map((item) => ({ ...item })),
    ...(pauseReason ? { pauseReason } : {}),
  });
  const emit = () => options.onChange?.(snapshot());
  const nextQueued = () => projects.find((item) => item.status === 'queued');

  const runOne = async (item: AutonomousProjectState) => {
    item.status = 'running';
    emit();
    let last: { error?: string; fatal?: boolean } = {};
    for (let attempt = 1; attempt <= retries + 1; attempt += 1) {
      item.attempts = attempt;
      let result: AutonomousProjectResult;
      try {
        result = await options.runProject(item.path, { attempt });
      } catch (error) {
        result = { ok: false, error: errorText(error) };
      }
      const ok = typeof result === 'boolean' ? result : result.ok;
      if (ok) {
        item.status = 'done';
        item.error = undefined;
        return;
      }
      last = typeof result === 'boolean' ? {} : { error: result.error, fatal: result.fatal };
      item.error = last.error;
      if (last.fatal) break;
      if (status === 'stopped') break;
    }
    item.status = 'needs-you';
    if (status === 'stopped') {
      // The user stopped the run; this project did not fail, it just did not finish.
      item.status = 'queued';
      item.error = undefined;
    } else if (last.fatal) {
      // Every project would fail the same way: hold the queue and keep this one first in line.
      item.status = 'queued';
      status = 'paused';
      pauseReason = last.error || 'A problem that affects every project stopped the queue.';
    }
  };

  const loop = async () => {
    while (status === 'running' || status === 'pausing') {
      if (status === 'pausing') {
        status = 'paused';
        emit();
        return;
      }
      const item = nextQueued();
      if (!item) break;
      await runOne(item);
      emit();
      // runOne may change the status (fatal error, stop); TypeScript cannot see that.
      const after = status as AutonomousQueueStatus;
      if (after === 'paused' || after === 'stopped') return;
    }
    const end = status as AutonomousQueueStatus;
    if (end === 'pausing') status = 'paused';
    else if (end === 'running') status = 'finished';
    emit();
  };

  let loopPromise: Promise<void> | null = null;
  const launch = () => {
    if (loopPromise) return;
    loopPromise = loop().finally(() => { loopPromise = null; });
  };

  return {
    start: async () => {
      if (status === 'idle' || status === 'stopped' || status === 'finished') {
        status = 'running';
        pauseReason = undefined;
        emit();
        launch();
      }
      // Settles when the queue finishes, pauses or stops; resume() starts a new pass.
      if (loopPromise) await loopPromise;
      return snapshot();
    },
    pause: () => {
      if (status === 'running') {
        status = 'pausing';
        emit();
      }
    },
    resume: () => {
      if (status === 'paused') {
        status = 'running';
        pauseReason = undefined;
        emit();
        launch();
      } else if (status === 'pausing') {
        status = 'running';
        emit();
      }
    },
    stop: () => {
      if (status === 'running' || status === 'pausing' || status === 'paused') {
        status = 'stopped';
        pauseReason = undefined;
        emit();
      }
    },
    retryProject: (path) => {
      const item = projects.find((entry) => entry.path === path);
      if (!item || item.status !== 'needs-you') return;
      item.status = 'queued';
      item.attempts = 0;
      item.error = undefined;
      if (status === 'finished') {
        status = 'running';
        emit();
        launch();
      } else {
        emit();
      }
    },
    /** Add a project to a queue that is already going (or finished). Returns false when it is already listed. */
    addProject: (path) => {
      if (projects.some((entry) => entry.path === path)) return false;
      projects.push({ path, status: 'queued', attempts: 0 });
      if (status === 'finished') {
        status = 'running';
        emit();
        launch();
      } else {
        emit();
      }
      return true;
    },
    snapshot,
  };
};
