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
  /** A waiting project the user holds back: the queue skips it until it is released (plan 99). */
  held?: boolean;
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
  /** Called when the user stops the project that is running, so the page can cancel its generation jobs. */
  abortProject?: (path: string) => void;
};

export type AutonomousQueue = {
  start: () => Promise<AutonomousQueueSnapshot>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  /** Put a parked project back in the queue after you fixed what stopped it. */
  retryProject: (path: string) => void;
  addProject: (path: string) => boolean;
  /**
   * Stops one project (plan 99): the project that is running is called off (abortProject) and parked as "needs-you" with the reason
   * "Stopped by you", and the queue moves on to the next one; a waiting project is parked without being started. The queue itself keeps going.
   * Returns false when the project is not waiting or running.
   */
  stopProject: (path: string) => boolean;
  /** Keeps a waiting project out of the run until it is released. */
  holdProject: (path: string) => boolean;
  releaseProject: (path: string) => boolean;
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
  /** The project the user stopped while it was running; its result is dropped when it comes back. */
  let stoppedRunning: string | null = null;
  /** The queue is paused only because every project left is held. */
  let heldPause = false;

  const snapshot = (): AutonomousQueueSnapshot => ({
    status,
    projects: projects.map((item) => ({ ...item })),
    ...(pauseReason ? { pauseReason } : {}),
  });
  const emit = () => options.onChange?.(snapshot());
  const nextQueued = () => projects.find((item) => item.status === 'queued' && !item.held);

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
        if (stoppedRunning === item.path) stoppedRunning = null; // it finished before the stop took effect
        return;
      }
      // Stopped by the user while it ran: no retries, and a fatal error it hit on the way out does not hold the queue.
      if (stoppedRunning === item.path) break;
      last = typeof result === 'boolean' ? {} : { error: result.error, fatal: result.fatal };
      item.error = last.error;
      if (last.fatal) break;
      if (status === 'stopped') break;
    }
    item.status = 'needs-you';
    if (stoppedRunning === item.path) {
      // The user stopped this project only: park it with the reason and let the queue go on with the next one.
      stoppedRunning = null;
      item.error = 'Stopped by you. Press Retry to run it again.';
    } else if (status === 'stopped') {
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
      if (!item) {
        // Only held projects are left: wait for a release instead of finishing.
        if (projects.some((entry) => entry.status === 'queued' && entry.held)) {
          status = 'paused';
          heldPause = true;
          pauseReason = 'The projects left are held. Release one to carry on.';
          emit();
          return;
        }
        break;
      }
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
        heldPause = false;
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
      item.held = false;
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
    stopProject: (path) => {
      const item = projects.find((entry) => entry.path === path);
      if (!item) return false;
      if (item.status === 'queued') {
        item.status = 'needs-you';
        item.held = false;
        item.error = 'Stopped by you. Press Retry to put it back in the queue.';
        emit();
        return true;
      }
      if (item.status === 'running' && stoppedRunning !== path) {
        stoppedRunning = path;
        try { options.abortProject?.(path); } catch { /* the page's cancel is a bonus; the project is parked either way */ }
        return true;
      }
      return false;
    },
    holdProject: (path) => {
      const item = projects.find((entry) => entry.path === path);
      if (!item || item.status !== 'queued' || item.held) return false;
      item.held = true;
      emit();
      return true;
    },
    releaseProject: (path) => {
      const item = projects.find((entry) => entry.path === path);
      if (!item || !item.held) return false;
      item.held = false;
      if (status === 'paused' && heldPause) {
        status = 'running';
        pauseReason = undefined;
        heldPause = false;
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
