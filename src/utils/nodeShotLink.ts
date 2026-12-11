// A Node Space node can be linked to a storyboard shot. The link is the shot's stable id (ShotPrompt.shotId) in the node's
// params, so it survives renumbering. Nothing flows by itself: the user (or an agent) takes the shot's prompt or picture into
// a node, or sends a node's result back, which adds a new version to the shot and selects it. An older version is never replaced.
import { unchainedPatch } from '../services/frameChain.ts';
import type { ShotPrompt } from '../types';

export const NODE_SHOT_PARAM = 'shotId';

export const linkedShotId = (params: Record<string, unknown> | undefined): string | null => {
  const value = params?.[NODE_SHOT_PARAM];
  return typeof value === 'string' && value ? value : null;
};

/** The node params with the link set, or removed when there is no shot id. */
export const withShotLink = (params: Record<string, unknown> | undefined, shotId: string | null | undefined): Record<string, unknown> => {
  const { [NODE_SHOT_PARAM]: _previous, ...rest } = params ?? {};
  return shotId ? { ...rest, [NODE_SHOT_PARAM]: shotId } : rest;
};

export type ShotLink =
  | { status: 'none' }
  | { status: 'ok'; shotId: string; shot: ShotPrompt }
  | { status: 'missing'; shotId: string };

export const resolveShotLink = (params: Record<string, unknown> | undefined, shots: readonly ShotPrompt[]): ShotLink => {
  const shotId = linkedShotId(params);
  if (!shotId) return { status: 'none' };
  const shot = shots.find((entry) => entry.shotId === shotId);
  return shot ? { status: 'ok', shotId, shot } : { status: 'missing', shotId };
};

export const shotName = (shot: ShotPrompt): string => `Shot ${shot.shotLabel?.trim() || shot.shot}`;

/** The line of a shot in the picker. */
export const shotOptionLabel = (shot: ShotPrompt): string => {
  const text = (shot.description || shot.prompt || '').replace(/\s+/g, ' ').trim();
  return text ? `${shotName(shot)}: ${text.length > 60 ? `${text.slice(0, 57)}...` : text}` : shotName(shot);
};

/** A shot named by its stable id, or by its current number. */
export const findShotForLink = (shots: readonly ShotPrompt[], ref: { shotId?: unknown; shot?: unknown }): ShotPrompt => {
  if (typeof ref.shotId === 'string' && ref.shotId) {
    const found = shots.find((entry) => entry.shotId === ref.shotId);
    if (!found) throw new Error(`No storyboard shot has the id ${ref.shotId}.`);
    return found;
  }
  const found = shots.find((entry) => entry.shot === ref.shot);
  if (!found) throw new Error(`Shot ${String(ref.shot)} not found in the storyboard.`);
  if (!found.shotId) throw new Error(`Shot ${found.shot} has no stable id yet.`);
  return found;
};

export type ShotSource = 'prompt' | 'motion' | 'picture';

/** What a node of this type can take from a shot. */
export const shotSourcesFor = (nodeType: string | undefined): ShotSource[] => {
  if (nodeType === 'prompt' || nodeType === 'llm') return ['prompt', 'motion'];
  if (nodeType === 'imageInput') return ['picture'];
  return [];
};

/** The value the shot gives a node, or an empty string when the shot has none. */
export const shotSourceValue = (shot: ShotPrompt, source: ShotSource): string => {
  if (source === 'prompt') return shot.prompt?.trim() || '';
  if (source === 'motion') return shot.motionPrompt?.trim() || '';
  return shot.imageUrl || '';
};

const RESULT_NODE_TYPES = new Set(['model', 'sampler', 'output', 'video', 'upscale', 'filter', 'chroma', 'blend', 'sketch', 'openpose', 'depth', 'faceRestore', 'bgRemove', 'rife']);

/** Whether a node of this type makes a picture or a clip that a shot can hold. */
export const canSendToShot = (nodeType: string | undefined): boolean => RESULT_NODE_TYPES.has(nodeType ?? '');

export type NodeResult = { url: string; type: 'image' | 'video'; id?: string; name?: string; generatedBy?: string };

type ResultItem = { id: string; type: string; url: string; name?: string; generatedBy?: string };
type ResultNode = { id: string; type?: string; data: { resultMediaId?: string; params?: Record<string, unknown> } };

const asResult = (item: ResultItem | undefined): NodeResult | null =>
  (item?.url && (item.type === 'image' || item.type === 'video')
    ? { url: item.url, type: item.type, id: item.id, name: item.name, generatedBy: item.generatedBy }
    : null);

/**
 * The latest picture or clip of a node: from the last run in this session, else the media item the node's last saved run made,
 * else the preview on the node. The library's copy of an item is preferred, because its address is the saved one.
 */
export const findNodeResult = (
  node: ResultNode,
  sources: { sessionResults?: Record<string, ResultItem | undefined>; mediaItems?: readonly ResultItem[] },
): NodeResult | null => {
  if (!canSendToShot(node.type)) return null;
  const media = sources.mediaItems ?? [];
  const session = sources.sessionResults?.[node.id];
  if (session) return asResult(media.find((item) => item.id === session.id) ?? session);
  const saved = node.data.resultMediaId ? asResult(media.find((item) => item.id === node.data.resultMediaId)) : null;
  if (saved) return saved;
  const url = node.data.params?.previewUrl;
  if (typeof url !== 'string' || !url) return null;
  const type = node.data.params?.previewType;
  return type === 'image' || type === 'video' ? { url, type } : null;
};

const versionsOf = (versions: readonly string[] | undefined, current: string | undefined): string[] => {
  const list = (versions ?? []).filter(Boolean);
  if (current && !list.includes(current)) list.push(current);
  return list;
};

/**
 * The temporary (blob:) addresses a send would put into, or leave in, the shot's version list. They have to be copied into
 * lasting ones first: the project saver does not keep an older clip version that only has a temporary address.
 */
export const temporaryUrlsForSend = (shot: ShotPrompt, result: Pick<NodeResult, 'url' | 'type'>): string[] => {
  const list = result.type === 'video' ? versionsOf(shot.videoVersions, shot.videoUrl) : versionsOf(shot.imageVersions, shot.imageUrl);
  return [...new Set([...list, result.url])].filter((url) => url.startsWith('blob:'));
};

export type SendToShot =
  | { ok: true; shots: ShotPrompt[]; kind: 'image' | 'video'; versionIndex: number; versionCount: number; added: boolean }
  | { ok: false; error: string };

/**
 * Adds the result to the shot's picture or clip versions and selects it. Every earlier version stays, including a current
 * picture or clip that was not yet in the list. A result already in the list is selected, not added twice.
 * `lasting` maps temporary addresses to the copies that replace them.
 */
export const sendResultToShot = (
  shots: readonly ShotPrompt[],
  shotId: string,
  result: { url: string; type: string; generatedBy?: string },
  lasting: Record<string, string> = {},
): SendToShot => {
  if (result.type !== 'image' && result.type !== 'video') return { ok: false, error: 'A shot can take a picture or a video, not this kind of output.' };
  if (!result.url) return { ok: false, error: 'This node has no result to send yet. Run the graph first.' };
  const index = shots.findIndex((entry) => entry.shotId === shotId);
  if (index < 0) return { ok: false, error: 'The linked shot is no longer in the storyboard.' };
  const shot = shots[index];
  const isVideo = result.type === 'video';
  const keep = (url: string) => lasting[url] ?? url;
  const versions = (isVideo ? versionsOf(shot.videoVersions, shot.videoUrl) : versionsOf(shot.imageVersions, shot.imageUrl)).map(keep);
  const url = keep(result.url);
  const added = !versions.includes(url);
  if (added) versions.push(url);
  const versionIndex = versions.indexOf(url);
  const updated: ShotPrompt = isVideo
    ? { ...shot, ...unchainedPatch(shot), videoUrl: url, videoVersions: versions, selectedVideoIndex: versionIndex }
    : { ...shot, imageUrl: url, imageVersions: versions, selectedVersionIndex: versionIndex, ...(result.generatedBy ? { generatedBy: result.generatedBy } : {}) };
  const next = shots.slice();
  next[index] = updated;
  return { ok: true, shots: next, kind: result.type, versionIndex, versionCount: versions.length, added };
};

type LinkNode = { id: string; data: { params?: Record<string, unknown> } };

/** The nodes whose linked shot is no longer in the storyboard. */
export const nodesWithMissingShot = <T extends LinkNode>(nodes: readonly T[], shots: readonly ShotPrompt[]): T[] =>
  nodes.filter((node) => resolveShotLink(node.data.params, shots).status === 'missing');
