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
