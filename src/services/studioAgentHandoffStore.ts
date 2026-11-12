import type { StudioAgentApprovalBundle, StudioAgentApprovalRequest, StudioAgentTask } from '../types';

export const STUDIO_AGENT_HANDOFF_KEY = 'studio_agent_handoff_v1';

export type StudioAgentHandoffRecord = {
  projectId: string;
  threadId: string;
  tasks: StudioAgentTask[];
  activeTaskId: string | null;
  approvalBundle: StudioAgentApprovalBundle | null;
  yielded: boolean;
  yieldReason: string | null;
  pendingApproval: StudioAgentApprovalRequest | null;
  pendingInput: Record<string, unknown> | null;
  updatedAt: string;
};

export type StudioAgentHandoffStore = {
  version: 1;
  contexts: Record<string, StudioAgentHandoffRecord>;
};

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export const studioAgentContextKey = (projectId: string, threadId: string) => `${projectId}::${threadId || 'default'}`;

const normalizeTask = (value: any, projectId: string, threadId: string): StudioAgentTask | null => {
  if (!value || typeof value.id !== 'string' || !Array.isArray(value.steps)) return null;
  const validTaskStatuses = new Set(['queued', 'planning', 'running', 'awaiting_approval', 'verifying', 'completed', 'failed', 'cancelled']);
  const validStepStatuses = new Set(['pending', 'running', 'completed', 'blocked', 'failed', 'cancelled']);
  const interrupted = ['planning', 'running', 'verifying'].includes(value.status);
  return {
    ...value,
    status: interrupted ? 'failed' : validTaskStatuses.has(value.status) ? value.status : 'failed',
    originProjectId: typeof value.originProjectId === 'string' ? value.originProjectId : projectId,
    originThreadId: typeof value.originThreadId === 'string' ? value.originThreadId : threadId,
    steps: value.steps.map((step: any) => ({
      ...step,
      status: step?.status === 'running' ? 'failed' : validStepStatuses.has(step?.status) ? step.status : 'failed',
      detail: step?.status === 'running' ? 'The app closed before this step finished. Review the result, then retry the run.' : step?.detail,
    })),
    resultSummary: interrupted ? 'The previous app session ended during this run. Review completed work, then retry from the first incomplete step.' : value.resultSummary,
  } as StudioAgentTask;
};

export const loadStudioAgentHandoffStore = (storage: StorageLike): StudioAgentHandoffStore => {
  try {
    const parsed = JSON.parse(storage.getItem(STUDIO_AGENT_HANDOFF_KEY) || 'null');
    if (!parsed || parsed.version !== 1 || typeof parsed.contexts !== 'object') return { version: 1, contexts: {} };
    const contexts: Record<string, StudioAgentHandoffRecord> = {};
    for (const [key, raw] of Object.entries(parsed.contexts as Record<string, any>)) {
      const projectId = typeof raw?.projectId === 'string' ? raw.projectId : key.split('::')[0];
      const threadId = typeof raw?.threadId === 'string' ? raw.threadId : key.split('::').slice(1).join('::');
      const tasks = Array.isArray(raw?.tasks) ? raw.tasks.map((task: any) => normalizeTask(task, projectId, threadId)).filter(Boolean) as StudioAgentTask[] : [];
      contexts[key] = {
        projectId, threadId, tasks,
        activeTaskId: tasks.some((task) => task.id === raw?.activeTaskId) ? raw.activeTaskId : tasks.at(-1)?.id || null,
        approvalBundle: raw?.approvalBundle && typeof raw.approvalBundle === 'object' ? raw.approvalBundle : null,
        yielded: raw?.yielded === true,
        yieldReason: typeof raw?.yieldReason === 'string' ? raw.yieldReason : null,
        pendingApproval: raw?.pendingApproval && typeof raw.pendingApproval === 'object' ? raw.pendingApproval : null,
        pendingInput: raw?.pendingInput && typeof raw.pendingInput === 'object' ? raw.pendingInput : null,
        updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      };
    }
    return { version: 1, contexts };
  } catch {
    return { version: 1, contexts: {} };
  }
};

export const saveStudioAgentHandoffRecord = (storage: StorageLike, record: StudioAgentHandoffRecord) => {
  const store = loadStudioAgentHandoffStore(storage);
  const key = studioAgentContextKey(record.projectId, record.threadId);
  storage.setItem(STUDIO_AGENT_HANDOFF_KEY, JSON.stringify({ ...store, contexts: { ...store.contexts, [key]: { ...record, updatedAt: new Date().toISOString() } } }));
};

export const transferStudioAgentHandoffs = (
  storage: StorageLike,
  fromProjectId: string,
  toProjectId: string,
  threadIdMap: Map<string, string>,
  mode: 'move' | 'copy',
) => {
  const store = loadStudioAgentHandoffStore(storage);
  const contexts = { ...store.contexts };
  for (const [sourceThreadId, targetThreadId] of threadIdMap) {
    const sourceKey = studioAgentContextKey(fromProjectId, sourceThreadId);
    const source = store.contexts[sourceKey];
    if (!source) continue;
    const tasks = source.tasks.map((task) => ({ ...task, originProjectId: toProjectId, originThreadId: targetThreadId }));
    contexts[studioAgentContextKey(toProjectId, targetThreadId)] = {
      ...source,
      projectId: toProjectId,
      threadId: targetThreadId,
      tasks,
      updatedAt: new Date().toISOString(),
    };
    if (mode === 'move') delete contexts[sourceKey];
  }
  storage.setItem(STUDIO_AGENT_HANDOFF_KEY, JSON.stringify({ version: 1, contexts }));
};

export const loadStudioAgentHandoffRecord = (storage: StorageLike, projectId: string, threadId: string): StudioAgentHandoffRecord => {
  const key = studioAgentContextKey(projectId, threadId);
  return loadStudioAgentHandoffStore(storage).contexts[key] || {
    projectId, threadId, tasks: [], activeTaskId: null, approvalBundle: null, yielded: false, yieldReason: null, pendingApproval: null, pendingInput: null, updatedAt: new Date().toISOString(),
  };
};

export const cancelStudioAgentTask = (task: StudioAgentTask, reason: string): StudioAgentTask => {
  const updatedAt = new Date().toISOString();
  return {
    ...task, status: 'cancelled', approvalRequest: null, updatedAt,
    steps: task.steps.map((step) => step.status === 'completed' ? step : { ...step, status: step.status === 'pending' ? 'pending' : 'cancelled', detail: step.status === 'pending' ? step.detail : reason, updatedAt }),
    resultSummary: reason,
  };
};
