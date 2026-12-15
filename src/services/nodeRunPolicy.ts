export const NODE_PROVIDER_KINDS: ReadonlySet<string> = new Set(['model','video','upscale','openpose','depth','faceRestore','bgRemove','rife','llm','music','sfx']);

export type NodeExecutionMode = 'local' | 'hybrid' | 'cloud';
export type NodeSafetyMode = 'draft' | 'review' | 'locked';

export const NODE_EXECUTION_MODE_COPY: Record<NodeExecutionMode, { label: string; description: string }> = {
  local: { label: 'Local only', description: 'Runs local processors only. Provider-backed nodes are blocked before submission.' },
  hybrid: { label: 'Mixed routing', description: 'Each node uses its configured local or provider route. The graph itself still runs in this app.' },
  cloud: { label: 'Provider allowed', description: 'Compatibility alias for saved Cloud graphs. Provider nodes run remotely; orchestration and local processors remain in this app.' },
};

export const NODE_SAFETY_MODE_COPY: Record<NodeSafetyMode, { label: string; description: string }> = {
  draft: { label: 'Run immediately', description: 'Runs after validation without a separate human approval step.' },
  review: { label: 'Review before run', description: 'First click prepares the validated run. A second explicit approval starts provider or local work.' },
  locked: { label: 'Locked', description: 'Prevents all execution while keeping the graph editable.' },
};

export const nodeReviewGateAction = (safetyMode: NodeSafetyMode, approvedForCurrentGraph: boolean): 'blocked' | 'stage' | 'run' => {
  if (safetyMode === 'locked') return 'blocked';
  if (safetyMode === 'review' && !approvedForCurrentGraph) return 'stage';
  return 'run';
};

export function nodeRunBlockedReason(safetyMode: string, executionMode: string, needsProvider: boolean): string | null {
  if (safetyMode === 'locked') return 'Graph is locked. Select Run immediately or Review before run.';
  if (executionMode === 'local' && needsProvider) return 'Local only cannot run provider-backed nodes. Select Mixed routing or Provider allowed.';
  return null;
}

// An empty optional input must not stop a run (APP-900). A Video node's start picture is optional: an Image In node connected to it
// that holds no picture means "no picture", and the clip is made from the prompt alone. A required input that is missing still
// stops, with a message that names the node and says what to do.
/** Video models that cannot run without a start picture (the label the node dispatches on). */
export const VIDEO_MODELS_NEEDING_PICTURE: ReadonlySet<string> = new Set(['Wan I2V']);

export type EmptyInputDecision =
  | { action: 'skip'; note: string }
  | { action: 'stop'; message: string };

/** True for an Image In node that holds nothing. */
export const isEmptyImageIn = (node: { type?: string; data?: { value?: string | null } } | null | undefined): boolean =>
  Boolean(node && node.type === 'imageInput' && !(node.data?.value ?? '').trim());

/**
 * What a node that reads a picture from an Image In node does when that Image In node is empty.
 * Only the Video node's start picture is optional, and not for a model that needs a picture; every other reader stops.
 */
export function emptyImageInDecision(input: { consumerType: string; consumerId: string; sourceId: string; modelLabel?: string }): EmptyInputDecision {
  const { consumerType, consumerId, sourceId } = input;
  const optional = consumerType === 'video' && !VIDEO_MODELS_NEEDING_PICTURE.has(input.modelLabel ?? '');
  if (optional) return { action: 'skip', note: `Image In ${sourceId} is empty: made from the prompt alone` };
  const what = consumerType === 'video' ? `Video ${consumerId} (${input.modelLabel || 'this model'}) needs a start picture` : `Node ${consumerId} (${consumerType}) needs its input`;
  const fix = consumerType === 'video' ? ', or remove its connection and pick a model that needs no picture' : ' (a picture or a video), or remove its connection';
  return { action: 'stop', message: `${what}, but Image In ${sourceId} is empty. Add a picture to Image In ${sourceId}${fix}.` };
}
