import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSISTANT_CONVERSATIONS_KEY, LEGACY_ASSISTANT_DRAFT_KEY, LEGACY_ASSISTANT_MESSAGES_KEY, archiveAssistantThread, createAssistantThread,
  ensureAssistantProject, exportAssistantThread, hashAssistantProjectPath, importLegacyAssistantThread,
  loadAssistantConversationStore, saveAssistantConversationStore, setActiveAssistantThread, transferAssistantProject,
  updateAssistantThread,
} from './assistantConversations.ts';

const memoryStorage = (seed: Record<string, string> = {}) => {
  const values = new Map(Object.entries(seed));
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); }, values };
};

test('legacy history is preserved but never silently copied into a project', () => {
  const storage = memoryStorage({ [LEGACY_ASSISTANT_MESSAGES_KEY]: JSON.stringify([{ role: 'user', text: 'legacy' }]), [LEGACY_ASSISTANT_DRAFT_KEY]: 'legacy draft' });
  let store = ensureAssistantProject(loadAssistantConversationStore(storage as any), 'project-a', 'A');
  assert.equal(store.legacyMessages[0].text, 'legacy');
  assert.equal(store.projects['project-a'].threads[0].messages.length, 0);
  store = importLegacyAssistantThread(store, 'project-a');
  assert.equal(store.projects['project-a'].threads[0].messages[0].text, 'legacy');
  assert.equal(store.projects['project-a'].threads[0].draft, 'legacy draft');
  assert.equal(store.legacyMessages[0].text, 'legacy');
});

test('projects and threads retain independent messages, drafts and provider settings', () => {
  let store = ensureAssistantProject(loadAssistantConversationStore(memoryStorage() as any), 'a', 'A');
  store = ensureAssistantProject(store, 'b', 'B');
  const aThread = store.projects.a.activeThreadId;
  store = updateAssistantThread(store, 'a', aThread, { draft: 'draft A', provider: 'codex', mode: 'thinking', messages: [{ role: 'user', text: 'A only' }], attachments: [{ id: 'image-1', name: 'frame.png', type: 'image/png', size: 4, dataUrl: 'data:image/png;base64,dGVzdA==' }], scrollTop: 240 });
  store = createAssistantThread(store, 'a', 'Second');
  assert.equal(store.projects.a.threads.length, 2);
  assert.equal(store.projects.b.threads[0].messages.length, 0);
  assert.equal(store.projects.a.threads.find((thread) => thread.id === aThread)?.provider, 'codex');
  assert.equal(store.projects.a.threads.find((thread) => thread.id === aThread)?.mode, 'thinking');
  assert.equal(store.projects.a.threads.find((thread) => thread.id === aThread)?.attachments[0].name, 'frame.png');
  assert.equal(store.projects.a.threads.find((thread) => thread.id === aThread)?.scrollTop, 240);
  store = setActiveAssistantThread(store, 'a', aThread);
  assert.equal(store.projects.a.activeThreadId, aThread);
});

test('first save moves unsaved chats while Save As copies them', () => {
  let store = ensureAssistantProject(loadAssistantConversationStore(memoryStorage() as any), 'unsaved-1', 'Draft');
  const original = store.projects['unsaved-1'].activeThreadId;
  store = updateAssistantThread(store, 'unsaved-1', original, { draft: 'keep me' });
  store = transferAssistantProject(store, 'unsaved-1', 'saved-a', 'A', 'move');
  assert.equal(store.projects['unsaved-1'], undefined);
  assert.equal(store.projects['saved-a'].threads[0].draft, 'keep me');
  store = transferAssistantProject(store, 'saved-a', 'saved-b', 'B', 'copy');
  assert.ok(store.projects['saved-a']);
  assert.equal(store.projects['saved-b'].threads[0].draft, 'keep me');
  assert.notEqual(store.projects['saved-a'].threads[0].id, store.projects['saved-b'].threads[0].id);
});

test('archive keeps at least one active conversation and export is portable JSON', () => {
  let store = ensureAssistantProject(loadAssistantConversationStore(memoryStorage() as any), 'a', 'A');
  const id = store.projects.a.activeThreadId;
  store = archiveAssistantThread(store, 'a', id);
  assert.ok(store.projects.a.threads.some((thread) => !thread.archived));
  assert.equal(JSON.parse(exportAssistantThread(store.projects.a.threads[0])).thread.projectId, 'a');
});

test('storage round trip and project path hashing are deterministic', () => {
  const storage = memoryStorage();
  const store = ensureAssistantProject(loadAssistantConversationStore(storage as any), 'a', 'A');
  saveAssistantConversationStore(storage as any, store);
  assert.ok(storage.values.has(ASSISTANT_CONVERSATIONS_KEY));
  assert.equal(loadAssistantConversationStore(storage as any).projects.a.label, 'A');
  assert.equal(hashAssistantProjectPath('F:\\Movie\\Project'), hashAssistantProjectPath('f:/movie/project/'));
});
