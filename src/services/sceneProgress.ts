/**
 * Progress by scene for the Dashboard (audit A-033): for each scene how many shots have a picture and a clip, which pictures
 * or clips no longer match their shot (out of date), and a short "needs attention" list. Plain data in, plain data out.
 * Approved shots are not counted here: a shot has no approval field yet (audit A-010).
 */
import type { ShotPrompt } from '../types';
import { shotStaleness } from './shotIdentity.ts';

export type SceneProgressRow = {
  /** The scene number, or 0 for shots that are not in a scene. */
  scene: number;
  label: string;
  total: number;
  framed: number;
  filmed: number;
  /** Shots whose picture or clip no longer matches what the shot says. */
  stale: number;
  /** Shots being made right now. */
  working: number;
};

export type AttentionItem = {
  shot: number;
  scene: number;
  kind: 'stale';
  text: string;
};

export type SceneProgress = { rows: SceneProgressRow[]; attention: AttentionItem[]; attentionTotal: number };

const has = (value?: string | null) => Boolean(value && value.trim());

/** At most this many lines of the attention list are returned; `attentionTotal` says how many there are. */
export const ATTENTION_LIMIT = 6;

export const sceneLabel = (scene: number, slugline?: string): string => {
  if (!scene) return 'No scene';
  const line = (slugline || '').trim();
  return line ? `Scene ${scene}: ${line}` : `Scene ${scene}`;
};

export const buildSceneProgress = (shots: ShotPrompt[], limit = ATTENTION_LIMIT): SceneProgress => {
  const rows = new Map<number, SceneProgressRow>();
  const attention: AttentionItem[] = [];
  const ordered = [...(shots || [])].sort((a, b) => a.shot - b.shot);
  for (const shot of ordered) {
    const scene = Number.isFinite(shot.sceneNumber) && (shot.sceneNumber as number) > 0 ? (shot.sceneNumber as number) : 0;
    let row = rows.get(scene);
    if (!row) {
      row = { scene, label: sceneLabel(scene, shot.sceneSlugline), total: 0, framed: 0, filmed: 0, stale: 0, working: 0 };
      rows.set(scene, row);
    } else if (/^Scene \d+$/.test(row.label) && shot.sceneSlugline?.trim()) {
      row.label = sceneLabel(scene, shot.sceneSlugline);
    }
    row.total += 1;
    if (has(shot.imageUrl)) row.framed += 1;
    if (has(shot.videoUrl)) row.filmed += 1;
    if (shot.isGenerating || shot.isFilming) row.working += 1;
    const stale = shotStaleness(shot);
    if (stale.image || stale.video) {
      row.stale += 1;
      attention.push({
        shot: shot.shot,
        scene,
        kind: 'stale',
        text: stale.image && stale.video ? 'picture and clip are out of date' : stale.image ? 'picture is out of date' : 'clip is out of date',
      });
    }
  }
  // Scenes in order; shots without a scene last.
  const sorted = [...rows.values()].sort((a, b) => (a.scene || Infinity) - (b.scene || Infinity));
  return { rows: sorted, attention: attention.slice(0, limit), attentionTotal: attention.length };
};
