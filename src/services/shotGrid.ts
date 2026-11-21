// What the review grid shows: one cell per shot with its picture and where it stands in the batch.

export type GridShot = {
  shot: number;
  sceneNumber?: number;
  shotLabel?: string;
  imageUrl?: string;
  videoUrl?: string;
  audioRemoved?: boolean;
  qa?: { flags: Array<{ code: string; message: string }> };
};

export type GridState = 'done' | 'active' | 'pending' | 'failed' | 'empty';

export type GridCell = {
  shot: number;
  scene: number | null;
  label: string;
  /** The picture to show for this mode, if there is one. */
  media: string | null;
  state: GridState;
  error?: string;
  flags: string[];
};

export type GridSnapshot = { pending: string[]; active: string[]; completed: string[]; failed: Array<{ id: string; error?: string }> } | null;

export type GridMode = 'frames' | 'clips';

export const gridCells = (shots: GridShot[], mode: GridMode, snapshot: GridSnapshot, sceneFilter: number | null = null): GridCell[] => {
  const failed = new Map((snapshot?.failed || []).map((entry) => [entry.id, entry.error]));
  return [...shots]
    .sort((a, b) => a.shot - b.shot)
    .filter((shot) => sceneFilter === null || shot.sceneNumber === sceneFilter)
    .map((shot) => {
      const id = String(shot.shot);
      const media = (mode === 'clips' ? shot.videoUrl : shot.imageUrl) || null;
      let state: GridState = media ? 'done' : 'empty';
      if (snapshot) {
        if (snapshot.active.includes(id)) state = 'active';
        else if (snapshot.pending.includes(id)) state = 'pending';
        else if (failed.has(id)) state = 'failed';
      }
      return {
        shot: shot.shot,
        scene: shot.sceneNumber ?? null,
        label: shot.shotLabel || `Shot ${shot.shot}`,
        media,
        state,
        error: failed.get(id),
        flags: (shot.qa?.flags || []).map((flag) => flag.message),
      };
    });
};

export const gridScenes = (shots: GridShot[]): number[] =>
  Array.from(new Set(shots.map((shot) => shot.sceneNumber).filter((value): value is number => typeof value === 'number'))).sort((a, b) => a - b);

export const gridSummary = (cells: GridCell[]): string => {
  const count = (state: GridState) => cells.filter((cell) => cell.state === state).length;
  const parts = [`${count('done')} done`];
  if (count('active')) parts.push(`${count('active')} running`);
  if (count('pending')) parts.push(`${count('pending')} waiting`);
  if (count('failed')) parts.push(`${count('failed')} failed`);
  if (count('empty')) parts.push(`${count('empty')} not made`);
  const flagged = cells.filter((cell) => cell.flags.length).length;
  if (flagged) parts.push(`${flagged} flagged`);
  return parts.join(' · ');
};

/** Times (seconds) at which a clip is sampled for the side-by-side view: start, middle, end. */
export const sampleTimes = (duration: number): number[] => {
  const length = Number.isFinite(duration) && duration > 0 ? duration : 8;
  return [0.3, length / 2, Math.max(0.3, length - 0.3)].map((time) => Math.round(time * 100) / 100);
};
