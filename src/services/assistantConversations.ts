import type { ChatMessage } from '../types';

export const ASSISTANT_CONVERSATIONS_KEY = 'assistant_conversations_v1';
export const LEGACY_ASSISTANT_MESSAGES_KEY = 'assistant_messages_v2';
export const LEGACY_ASSISTANT_DRAFT_KEY = 'assistant_draft_v1';
export const ASSISTANT_UNSAVED_ID_KEY = 'assistant_unsaved_project_id_v1';

export type AssistantAttachment = {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl?: string;
  /** Text read from a document (PDF, Word, Markdown, …); images use dataUrl instead. */
  text?: string;
  clipped?: boolean;
};

export type AssistantThread = {
  id: string;
  projectId: string;
  title: string;
  provider: 'gemini' | 'local' | 'claude-code' | 'codex' | 'gemini-cli';
  /** True once the user picked the provider or model for this conversation. */
  providerChosen?: boolean;
  /** Model id for the provider; empty or missing means the provider's default. */
  model?: string;
  mode: 'chat' | 'search' | 'thinking';
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  draft: string;
  attachments: AssistantAttachment[];
  scrollTop: number;
  archived: boolean;
  agentSessionIds: Partial<Record<'claude-code' | 'codex' | 'gemini-cli', string>>;
};

export type AssistantProjectChats = {
  id: string;
  label: string;
  /** Folder of the project, once it has one. Lets a chat be opened from another project. */
  path?: string;
  activeThreadId: string;
  threads: AssistantThread[];
};

export type AssistantConversationStore = {
  version: 1;
  projects: Record<string, AssistantProjectChats>;
  legacyMessages: ChatMessage[];
  legacyDraft?: string;
  legacyImportedAt?: string;
};

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

const now = () => new Date().toISOString();
const makeId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 9)}`;
const safeMessages = (value: unknown): ChatMessage[] => Array.isArray(value)
  ? value.filter((entry: any) => entry && ['user', 'model', 'tool'].includes(entry.role)).map((entry: any) => ({
    id: typeof entry.id === 'string' ? entry.id : makeId(entry.role),
    role: entry.role,
    text: typeof entry.text === 'string' ? entry.text : '',
    toolCalls: entry.toolCalls,
    toolResponses: entry.toolResponses,
    grounding: Array.isArray(entry.grounding) ? entry.grounding : undefined,
    rating: entry.rating === 'up' || entry.rating === 'down' ? entry.rating : undefined,
    createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : now(),
    ...(Array.isArray(entry.attachments) && entry.attachments.length > 0 ? {
      attachments: entry.attachments
        .filter((item: any) => item && typeof item.name === 'string' && typeof item.text === 'string')
        .slice(0, 8)
        .map((item: any) => ({ name: item.name, text: item.text, ...(item.clipped === true ? { clipped: true } : {}) })),
    } : {}),
  })) : [];

const newThread = (projectId: string, title = 'New conversation'): AssistantThread => {
  const timestamp = now();
  return {
    id: makeId('thread'), projectId, title, provider: 'gemini', mode: 'chat', createdAt: timestamp, updatedAt: timestamp,
    messages: [], draft: '', attachments: [], scrollTop: 0, archived: false, agentSessionIds: {},
  };
};

const normalizeThread = (value: any, projectId: string): AssistantThread => ({
  ...newThread(projectId, typeof value?.title === 'string' && value.title.trim() ? value.title.trim() : 'Conversation'),
  id: typeof value?.id === 'string' ? value.id : makeId('thread'),
  projectId,
  provider: value?.provider === 'claude-code' || value?.provider === 'codex' || value?.provider === 'gemini-cli' || value?.provider === 'local' ? value.provider : 'gemini',
  ...(value?.providerChosen === true ? { providerChosen: true } : {}),
  ...(typeof value?.model === 'string' && value.model ? { model: value.model.slice(0, 200) } : {}),
  mode: value?.mode === 'search' || value?.mode === 'thinking' ? value.mode : 'chat',
  createdAt: typeof value?.createdAt === 'string' ? value.createdAt : now(),
  updatedAt: typeof value?.updatedAt === 'string' ? value.updatedAt : now(),
  messages: safeMessages(value?.messages).slice(-200),
  draft: typeof value?.draft === 'string' ? value.draft : '',
  attachments: Array.isArray(value?.attachments) ? value.attachments.filter((item: any) => item && typeof item.name === 'string').slice(0, 8) : [],
  scrollTop: Number.isFinite(value?.scrollTop) ? Math.max(0, value.scrollTop) : 0,
  archived: value?.archived === true,
  agentSessionIds: value?.agentSessionIds && typeof value.agentSessionIds === 'object' ? value.agentSessionIds : {},
});

export const createEmptyAssistantStore = (legacyMessages: ChatMessage[] = [], legacyDraft = ''): AssistantConversationStore => ({
  version: 1, projects: {}, legacyMessages: safeMessages(legacyMessages), legacyDraft,
});

export const loadAssistantConversationStore = (storage: StorageLike): AssistantConversationStore => {
  let legacy: ChatMessage[] = [];
  const legacyDraft = storage.getItem(LEGACY_ASSISTANT_DRAFT_KEY) || '';
  try { legacy = safeMessages(JSON.parse(storage.getItem(LEGACY_ASSISTANT_MESSAGES_KEY) || '[]')); } catch { /* preserve as empty */ }
  try {
    const parsed = JSON.parse(storage.getItem(ASSISTANT_CONVERSATIONS_KEY) || 'null');
    if (!parsed || parsed.version !== 1 || typeof parsed.projects !== 'object') return createEmptyAssistantStore(legacy, legacyDraft);
    const projects: Record<string, AssistantProjectChats> = {};
    for (const [id, value] of Object.entries(parsed.projects as Record<string, any>)) {
      const threads = Array.isArray(value?.threads) ? value.threads.map((thread: any) => normalizeThread(thread, id)) : [];
      const ensured = threads.length ? threads : [newThread(id)];
      projects[id] = { id, label: typeof value?.label === 'string' ? value.label : 'Project', ...(typeof value?.path === 'string' && value.path ? { path: value.path } : {}), activeThreadId: ensured.some((thread) => thread.id === value?.activeThreadId) ? value.activeThreadId : ensured[0].id, threads: ensured };
    }
    return { version: 1, projects, legacyMessages: safeMessages(parsed.legacyMessages).length ? safeMessages(parsed.legacyMessages) : legacy, legacyDraft: typeof parsed.legacyDraft === 'string' ? parsed.legacyDraft : legacyDraft, legacyImportedAt: typeof parsed.legacyImportedAt === 'string' ? parsed.legacyImportedAt : undefined };
  } catch {
    return createEmptyAssistantStore(legacy, legacyDraft);
  }
};

/** Fired on `window` after the store is written; `detail.origin` names the writer, if it gave one. */
export const ASSISTANT_STORE_CHANGED_EVENT = 'assistant-conversations-changed';

/**
 * Write the store. Every open assistant panel keeps its own copy in memory, so a write made
 * elsewhere (a project save moving chats, another panel) is announced: panels other than
 * `origin` reload, instead of later overwriting the change with their stale copy.
 */
export const saveAssistantConversationStore = (storage: StorageLike, store: AssistantConversationStore, origin?: string) => {
  storage.setItem(ASSISTANT_CONVERSATIONS_KEY, JSON.stringify(store));
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent(ASSISTANT_STORE_CHANGED_EVENT, { detail: { origin } }));
  }
};

export const hashAssistantProjectPath = (path: string): string => {
  const normalized = path.trim().replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
  let hash = 2166136261;
  for (let index = 0; index < normalized.length; index += 1) {
    hash ^= normalized.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `saved-${(hash >>> 0).toString(16).padStart(8, '0')}`;
};

export const getUnsavedAssistantProjectId = (storage: StorageLike): string => {
  const existing = storage.getItem(ASSISTANT_UNSAVED_ID_KEY);
  if (existing) return existing;
  const created = makeId('unsaved');
  storage.setItem(ASSISTANT_UNSAVED_ID_KEY, created);
  return created;
};

export const ensureAssistantProject = (store: AssistantConversationStore, projectId: string, label: string, path?: string | null): AssistantConversationStore => {
  const existing = store.projects[projectId];
  if (existing) {
    const nextPath = path || existing.path;
    if (existing.label === label && existing.path === nextPath) return store;
    return { ...store, projects: { ...store.projects, [projectId]: { ...existing, label, ...(nextPath ? { path: nextPath } : {}) } } };
  }
  const thread = newThread(projectId);
  return { ...store, projects: { ...store.projects, [projectId]: { id: projectId, label, ...(path ? { path } : {}), activeThreadId: thread.id, threads: [thread] } } };
};

export const createAssistantThread = (store: AssistantConversationStore, projectId: string, title = 'New conversation'): AssistantConversationStore => {
  const project = store.projects[projectId];
  if (!project) return store;
  const thread = newThread(projectId, title);
  return { ...store, projects: { ...store.projects, [projectId]: { ...project, activeThreadId: thread.id, threads: [thread, ...project.threads] } } };
};

export const updateAssistantThread = (store: AssistantConversationStore, projectId: string, threadId: string, patch: Partial<AssistantThread>): AssistantConversationStore => {
  const project = store.projects[projectId];
  if (!project) return store;
  return { ...store, projects: { ...store.projects, [projectId]: { ...project, threads: project.threads.map((thread) => thread.id === threadId ? { ...thread, ...patch, id: thread.id, projectId, updatedAt: now() } : thread) } } };
};

export const setActiveAssistantThread = (store: AssistantConversationStore, projectId: string, threadId: string): AssistantConversationStore => {
  const project = store.projects[projectId];
  if (!project?.threads.some((thread) => thread.id === threadId)) return store;
  return { ...store, projects: { ...store.projects, [projectId]: { ...project, activeThreadId: threadId } } };
};

export const importLegacyAssistantThread = (store: AssistantConversationStore, projectId: string): AssistantConversationStore => {
  const project = store.projects[projectId];
  if (!project || (!store.legacyMessages.length && !store.legacyDraft)) return store;
  const thread = { ...newThread(projectId, 'Imported legacy shared chat'), messages: safeMessages(store.legacyMessages), draft: store.legacyDraft || '', updatedAt: now() };
  return { ...store, legacyImportedAt: now(), projects: { ...store.projects, [projectId]: { ...project, activeThreadId: thread.id, threads: [thread, ...project.threads] } } };
};

export const transferAssistantProject = (store: AssistantConversationStore, fromId: string, toId: string, toLabel: string, mode: 'move' | 'copy'): AssistantConversationStore => {
  if (fromId === toId || !store.projects[fromId]) return ensureAssistantProject(store, toId, toLabel);
  const source = store.projects[fromId];
  const idMap = new Map<string, string>();
  const threads = source.threads.map((thread) => {
    const id = makeId('thread'); idMap.set(thread.id, id);
    return { ...thread, id, projectId: toId, agentSessionIds: {}, updatedAt: now() };
  });
  const target = { id: toId, label: toLabel, activeThreadId: idMap.get(source.activeThreadId) || threads[0].id, threads };
  const projects = { ...store.projects, [toId]: target };
  if (mode === 'move') delete projects[fromId];
  return { ...store, projects };
};

export const archiveAssistantThread = (store: AssistantConversationStore, projectId: string, threadId: string): AssistantConversationStore => {
  const project = store.projects[projectId];
  if (!project) return store;
  const threads = project.threads.map((thread) => thread.id === threadId ? { ...thread, archived: true, updatedAt: now() } : thread);
  const nextActive = threads.find((thread) => !thread.archived && thread.id !== threadId) || newThread(projectId);
  const finalThreads = threads.some((thread) => thread.id === nextActive.id) ? threads : [nextActive, ...threads];
  return { ...store, projects: { ...store.projects, [projectId]: { ...project, activeThreadId: project.activeThreadId === threadId ? nextActive.id : project.activeThreadId, threads: finalThreads } } };
};

export const exportAssistantThread = (thread: AssistantThread) => JSON.stringify({ exportedAt: now(), thread }, null, 2);

/** One project's conversations as shown in the Assistant's sidebar. */
export type AssistantProjectGroup = {
  id: string;
  label: string;
  path?: string;
  current: boolean;
  /** The folder's name, set only when another listed project has the same label. */
  detail?: string;
  /** False for another project that has no folder: its chats can be seen but not opened. */
  openable: boolean;
  activeThreadId: string;
  threads: AssistantThread[];
};

const hasContent = (thread: AssistantThread) => thread.messages.length > 0 || Boolean(thread.draft.trim());

/**
 * Conversations grouped by project for the sidebar: the open project first (always listed),
 * then the others by most recent activity. Archived conversations are left out, and so are
 * other projects' untouched "New conversation" placeholders. A search matches conversation
 * titles and project names.
 */
export const groupAssistantThreads = (
  store: AssistantConversationStore,
  currentProjectId: string,
  search = '',
  resolvePath: (projectId: string) => string | undefined = () => undefined,
): AssistantProjectGroup[] => {
  const query = search.trim().toLowerCase();
  const newest = (threads: AssistantThread[]) => threads.reduce((latest, thread) => (thread.updatedAt > latest ? thread.updatedAt : latest), '');
  const groups: AssistantProjectGroup[] = [];
  for (const project of Object.values(store.projects)) {
    const current = project.id === currentProjectId;
    const path = project.path || resolvePath(project.id);
    const projectMatches = Boolean(query) && project.label.toLowerCase().includes(query);
    const threads = project.threads
      .filter((thread) => !thread.archived && (current || hasContent(thread)))
      .filter((thread) => !query || projectMatches || thread.title.toLowerCase().includes(query) || (current && thread.id === project.activeThreadId))
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
    if (!current && threads.length === 0) continue;
    groups.push({ id: project.id, label: project.label, path, current, openable: current || Boolean(path), activeThreadId: project.activeThreadId, threads });
  }
  const labelCount = new Map<string, number>();
  for (const group of groups) labelCount.set(group.label.toLowerCase(), (labelCount.get(group.label.toLowerCase()) || 0) + 1);
  for (const group of groups) {
    if ((labelCount.get(group.label.toLowerCase()) || 0) < 2) continue;
    const folder = group.path?.replace(/[\\/]+$/, '').split(/[\\/]/).slice(-2).join('/');
    group.detail = folder || (group.openable ? undefined : 'never saved');
  }
  return groups.sort((a, b) => (a.current ? -1 : b.current ? 1 : newest(b.threads).localeCompare(newest(a.threads))));
};

/**
 * Delete one conversation for good. The open project always keeps a conversation to write in, so
 * its last one is replaced by an empty one; another project whose last conversation goes is
 * removed from the store.
 */
export const deleteAssistantThread = (store: AssistantConversationStore, projectId: string, threadId: string, currentProjectId: string): AssistantConversationStore => {
  const project = store.projects[projectId];
  if (!project || !project.threads.some((thread) => thread.id === threadId)) return store;
  const remaining = project.threads.filter((thread) => thread.id !== threadId);
  if (remaining.length === 0 && projectId !== currentProjectId) return deleteAssistantProject(store, projectId, currentProjectId);
  const threads = remaining.length ? remaining : [newThread(projectId)];
  const activeThreadId = project.activeThreadId === threadId ? (threads.find((thread) => !thread.archived) || threads[0]).id : project.activeThreadId;
  return { ...store, projects: { ...store.projects, [projectId]: { ...project, activeThreadId, threads } } };
};

/** Delete every conversation of a project for good. The open project is left with one empty conversation. */
export const deleteAssistantProject = (store: AssistantConversationStore, projectId: string, currentProjectId: string): AssistantConversationStore => {
  const project = store.projects[projectId];
  if (!project) return store;
  const projects = { ...store.projects };
  if (projectId === currentProjectId) {
    const thread = newThread(projectId);
    projects[projectId] = { ...project, activeThreadId: thread.id, threads: [thread] };
  } else {
    delete projects[projectId];
  }
  return { ...store, projects };
};

/** A project's chats that may be unreachable: no folder at all, or a folder that must be checked. */
export type AssistantCleanupCandidate = { id: string; label: string; path?: string; chats: number };

/**
 * Every project other than the open one, with the folder its chats belong to (if any) and how
 * many chats it holds. The caller decides which are gone: one with no folder was never saved
 * and can never be opened; one with a folder is gone only if that folder no longer holds a project.
 */
export const listAssistantCleanupCandidates = (
  store: AssistantConversationStore,
  currentProjectId: string,
  resolvePath: (projectId: string) => string | undefined = () => undefined,
): AssistantCleanupCandidate[] =>
  Object.values(store.projects)
    .filter((project) => project.id !== currentProjectId)
    .map((project) => ({ id: project.id, label: project.label, path: project.path || resolvePath(project.id), chats: project.threads.filter((thread) => !thread.archived).length }));

/** Delete the chats of several projects at once. The open project is never removed. */
export const deleteAssistantProjects = (store: AssistantConversationStore, projectIds: string[], currentProjectId: string): AssistantConversationStore =>
  projectIds.filter((id) => id !== currentProjectId).reduce((next, id) => deleteAssistantProject(next, id, currentProjectId), store);
