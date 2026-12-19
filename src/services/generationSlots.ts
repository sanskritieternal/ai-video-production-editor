// One pool of places for everything the Concept, Storyboard and Filming batches make at the same time.
// The "At the same time" setting (generationLanes.ts) is the size of the pool, so two batches that run together share the
// provider plan instead of each using all of it. Pure code apart from the shared pool at the bottom, so it runs under node's test runner.
import { getGenerationLanes, subscribeGenerationLanes } from './generationLanes.ts';

export type SlotRelease = () => void;

export type SlotPool = {
  /** Waits (first come, first served) for a free place. Resolves with a function that gives the place back, or null when `cancel(owner)` was called first. */
  acquire: (owner: object) => Promise<SlotRelease | null>;
  /** Drops every place the owner is still waiting for (a stopped batch). Places it already holds are given back by the owner. */
  cancel: (owner: object) => void;
  /** Looks again after the size changed. */
  recheck: () => void;
  inUse: () => number;
  waiting: () => number;
};

export const createSlotPool = (getLimit: () => number): SlotPool => {
  let used = 0;
  const queue: Array<{ owner: object; resolve: (release: SlotRelease | null) => void }> = [];
  const limit = () => Math.max(1, Math.floor(getLimit() || 1));
  const makeRelease = (): SlotRelease => {
    let given = false;
    return () => {
      if (given) return;
      given = true;
      used -= 1;
      drain();
    };
  };
  function drain() {
    while (queue.length > 0 && used < limit()) {
      const next = queue.shift()!;
      used += 1;
      next.resolve(makeRelease());
    }
  }
  return {
    acquire: (owner) => new Promise<SlotRelease | null>((resolve) => { queue.push({ owner, resolve }); drain(); }),
    cancel: (owner) => {
      for (let index = queue.length - 1; index >= 0; index -= 1) {
        if (queue[index].owner !== owner) continue;
        queue[index].resolve(null);
        queue.splice(index, 1);
      }
    },
    recheck: drain,
    inUse: () => used,
    waiting: () => queue.length,
  };
};

/** The pool of the whole app, sized by the "At the same time" setting; a change of the setting takes effect for the next place that is asked for. */
export const generationSlots: SlotPool = createSlotPool(() => getGenerationLanes());
subscribeGenerationLanes(() => generationSlots.recheck());
