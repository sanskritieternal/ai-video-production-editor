// Auto-chain frames (plan 58, APP-595): in "Auto-chain" a shot starts from a frame near the end of the clip before it.
// Everything here is pure. The frame itself is read from the video by chainFrameRead.ts.

import type { ShotPrompt } from '../types';
import { previousInScreenOrder, screenOrder } from '../utils/shotOrder.ts';

export type FrameMode = 'manual' | 'auto-chain';
/** A shot's own choice. Absent: follow the chain. 'across': also chain from the scene before (for a scene's first shot). */
export type ShotFrameChain = 'off' | 'pinned' | 'across';

/** After this many chained clips in a row the shot suggests starting again from its storyboard frame. */
export const CHAIN_DRIFT_HINT_AT = 5;
export const CHAIN_NOTE_PREFIX = 'Frame chain:';

type ChainShot = Pick<ShotPrompt,
  'shot' | 'shotId' | 'sceneNumber' | 'sceneShotNumber' | 'videoUrl' | 'videoVersions' | 'selectedVideoIndex'
  | 'startFrameUrl' | 'frameChain' | 'chainedFromShotId' | 'chainedFromTake' | 'previousStartFrameUrl'>;

/** Which take of a shot is the current one. A position in the take list, because a clip's address changes when it is saved. */
export const takeOf = (shot: Pick<ShotPrompt, 'videoUrl' | 'videoVersions' | 'selectedVideoIndex'>): number => {
  const versions = shot.videoVersions || [];
  const selected = shot.selectedVideoIndex;
  if (selected !== undefined && versions[selected] === shot.videoUrl) return selected;
  const found = shot.videoUrl ? versions.indexOf(shot.videoUrl) : -1;
  return found >= 0 ? found : selected ?? 0;
};

/** A shot's lasting identity. The number changes when shots are inserted or renumbered, so links never use it. */
export const chainIdOf = (shot: Pick<ShotPrompt, 'shot' | 'shotId'>): string => shot.shotId || `#${shot.shot}`;

/** The shot whose clip this one would continue, whether or not that clip exists yet. */
export const chainSourceOf = <T extends ChainShot>(shots: T[], shotNumber: number, mode: FrameMode | undefined): T | null => {
  if (mode !== 'auto-chain') return null;
  const shot = shots.find((entry) => entry.shot === shotNumber);
  if (!shot || shot.frameChain === 'off' || shot.frameChain === 'pinned') return null;
  const previous = previousInScreenOrder(shots, shotNumber);
  if (!previous) return null;
  if (previous.sceneNumber !== shot.sceneNumber && shot.frameChain !== 'across') return null;
  return previous;
};

export type StartPlan<T> =
  /** Take a frame from the end of `from`'s clip. */
  | { kind: 'chain'; from: T }
  /** Use the shot's own frame. `restore`: its start frame is an old chained one and must be put back first. */
  | { kind: 'own'; reason: 'manual' | 'pinned' | 'off' | 'first-of-scene' | 'no-clip'; restore: boolean; from?: T };

export const planStartFrame = <T extends ChainShot>(shots: T[], shotNumber: number, mode: FrameMode | undefined): StartPlan<T> => {
  const shot = shots.find((entry) => entry.shot === shotNumber);
  const restore = shot?.chainedFromShotId !== undefined;
  if (mode !== 'auto-chain') return { kind: 'own', reason: 'manual', restore };
  if (shot?.frameChain === 'pinned') return { kind: 'own', reason: 'pinned', restore: false };
  if (shot?.frameChain === 'off') return { kind: 'own', reason: 'off', restore };
  const from = chainSourceOf(shots, shotNumber, mode);
  if (!from) return { kind: 'own', reason: 'first-of-scene', restore };
  if (!from.videoUrl) return { kind: 'own', reason: 'no-clip', restore, from };
  return { kind: 'chain', from };
};

export type ChainPatch = Partial<Pick<ShotPrompt, 'startFrameUrl' | 'previousStartFrameUrl' | 'chainedFromShotId' | 'chainedFromTake' | 'frameChain'>>;

/** The shot after a clip was filmed from `frameUrl`. The start frame the user had before the first link is kept. */
export const chainedPatch = (shot: ChainShot, frameUrl: string, from: ChainShot): ChainPatch => ({
  previousStartFrameUrl: shot.chainedFromShotId === undefined ? shot.startFrameUrl : shot.previousStartFrameUrl,
  startFrameUrl: frameUrl,
  chainedFromShotId: chainIdOf(from),
  chainedFromTake: takeOf(from),
});

/** The shot with its own start frame back. Nothing changes when it was not chained. */
export const unchainedPatch = (shot: ChainShot): ChainPatch => (shot.chainedFromShotId === undefined ? {} : {
  startFrameUrl: shot.previousStartFrameUrl,
  previousStartFrameUrl: undefined,
  chainedFromShotId: undefined,
  chainedFromTake: undefined,
});

/** "Pin": keep the picture that is there now; the chain leaves it alone. */
export const pinnedPatch = (startFrameUrl: string | undefined): ChainPatch => ({
  startFrameUrl,
  frameChain: 'pinned',
  previousStartFrameUrl: undefined,
  chainedFromShotId: undefined,
  chainedFromTake: undefined,
});

/** The user put a picture of their own in Start Frame (an upload or a built panel): in Auto-chain it is pinned. */
export const ownStartFramePatch = (shot: ChainShot, startFrameUrl: string, mode: FrameMode | undefined): ChainPatch =>
  (mode === 'auto-chain' ? pinnedPatch(startFrameUrl) : { ...unchainedPatch(shot), startFrameUrl });

export type ChainStatus = {
  chained: boolean;
  fromShot?: number;
  /** How many chained clips in a row end with this one. */
  depth: number;
  /** The clip it started from is no longer the clip before it. */
  outOfDate: boolean;
};

/** What the screen says about each shot's chain. */
export const chainStatuses = <T extends ChainShot>(shots: T[]): Map<number, ChainStatus> => {
  const result = new Map<number, ChainStatus>();
  const ordered = screenOrder(shots);
  // Screen order, so the shot a link comes from is worked out before the shot that uses it.
  ordered.forEach((shot, index) => {
    if (shot.chainedFromShotId === undefined) {
      result.set(shot.shot, { chained: false, depth: 0, outOfDate: false });
      return;
    }
    const previous = index > 0 ? ordered[index - 1] : null;
    const source = previous && chainIdOf(previous) === shot.chainedFromShotId ? previous : null;
    const before = source ? result.get(source.shot) : undefined;
    result.set(shot.shot, {
      chained: true,
      fromShot: shots.find((entry) => chainIdOf(entry) === shot.chainedFromShotId)?.shot,
      depth: (before?.depth || 0) + 1,
      outOfDate: !source || !source.videoUrl || takeOf(source) !== shot.chainedFromTake || Boolean(before?.outOfDate),
    });
  });
  return result;
};
