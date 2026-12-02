import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSISTANT_CONVERSATIONS_KEY, LEGACY_ASSISTANT_DRAFT_KEY, LEGACY_ASSISTANT_MESSAGES_KEY, archiveAssistantThread, createAssistantThread,
  deleteAssistantProject, deleteAssistantProjects, deleteAssistantThread, listAssistantCleanupCandidates,
  ensureAssistantProject, exportAssistantThread, groupAssistantThreads, hashAssistantProjectPath, importLegacyAssistantThread,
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

test('the sidebar groups chats by project, the open project first, and hides empty placeholders elsewhere', () => {
  const memory = new Map<string, string>();
  const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value); } };
  let store = loadAssistantConversationStore(storage);
  store = ensureAssistantProject(store, 'saved-aaa', 'Ekadashi', 'D:/Projects/Ekadashi');
  store = ensureAssistantProject(store, 'saved-bbb', 'Harbour');
  store = ensureAssistantProject(store, 'unsaved-1', 'Untitled project');
  const first = (id: string) => store.projects[id].threads[0].id;
  store = updateAssistantThread(store, 'saved-aaa', first('saved-aaa'), { title: 'Shot list ideas', messages: [{ id: 'm1', role: 'user', text: 'hi' }] as any, updatedAt: '2026-11-10T10:00:00.000Z' });
  store = updateAssistantThread(store, 'saved-bbb', first('saved-bbb'), { title: 'Poster copy', messages: [{ id: 'm2', role: 'user', text: 'hi' }] as any, updatedAt: '2026-11-12T10:00:00.000Z' });

  // Harbour is open. Its folder is not stored with the chats, so it is looked up.
  const groups = groupAssistantThreads(store, 'saved-bbb', '', (id) => (id === 'saved-bbb' ? 'D:/Projects/Harbour' : undefined));
  assert.deepEqual(groups.map((group) => [group.label, group.current, group.openable]), [['Harbour', true, true], ['Ekadashi', false, true]]);
  assert.equal(groups[1].path, 'D:/Projects/Ekadashi');
  assert.deepEqual(groups[1].threads.map((thread) => thread.title), ['Shot list ideas']);

  // The untouched placeholder of the unsaved project is not listed; once it has content it is, but cannot be opened.
  store = updateAssistantThread(store, 'unsaved-1', first('unsaved-1'), { title: 'Loose idea', draft: 'what if' });
  const withUnsaved = groupAssistantThreads(store, 'saved-bbb');
  const unsaved = withUnsaved.find((group) => group.id === 'unsaved-1');
  assert.equal(unsaved?.openable, false);

  // Search matches chat titles and project names; the open project stays listed.
  assert.deepEqual(groupAssistantThreads(store, 'saved-bbb', 'shot').map((group) => group.label), ['Harbour', 'Ekadashi']);
  assert.deepEqual(groupAssistantThreads(store, 'saved-bbb', 'ekad').map((group) => [group.label, group.threads.length]), [['Harbour', 1], ['Ekadashi', 1]]);
  assert.deepEqual(groupAssistantThreads(store, 'saved-bbb', 'zzz').map((group) => group.label), ['Harbour']);
});

test('a project keeps the folder recorded with its chats', () => {
  const memory = new Map<string, string>();
  const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value); } };
  let store = ensureAssistantProject(loadAssistantConversationStore(storage), 'saved-aaa', 'Ekadashi');
  assert.equal(store.projects['saved-aaa'].path, undefined);
  store = ensureAssistantProject(store, 'saved-aaa', 'Ekadashi', 'D:/Projects/Ekadashi');
  assert.equal(store.projects['saved-aaa'].path, 'D:/Projects/Ekadashi');
  // A later call without a folder does not forget it.
  assert.equal(ensureAssistantProject(store, 'saved-aaa', 'Ekadashi renamed').projects['saved-aaa'].path, 'D:/Projects/Ekadashi');
  saveAssistantConversationStore(storage, store);
  assert.equal(loadAssistantConversationStore(storage).projects['saved-aaa'].path, 'D:/Projects/Ekadashi');
});

/**
 * The projects other than the open one are listed newest chat first, and `updateAssistantThread` stamps a chat with the clock (a `updatedAt` in the patch is
 * overwritten). A test that updates two projects one after the other therefore gets an order that depends on whether the clock ticked between the two calls
 * (APP-238: 476 of 200,000 runs on the real clock). These tests pin the clock instead and move it by hand.
 */
const withClock = <T>(startIso: string, run: (setClock: (iso: string) => void) => T): T => {
  mock.timers.enable({ apis: ['Date'], now: Date.parse(startIso) });
  try { return run((iso) => mock.timers.setTime(Date.parse(iso))); } finally { mock.timers.reset(); }
};

test('projects with the same name are told apart by their folder', () => {
  const memory = new Map<string, string>();
  const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value); } };
  withClock('2026-11-10T10:00:00.000Z', (setClock) => {
    let store = loadAssistantConversationStore(storage);
    store = ensureAssistantProject(store, 'saved-1', 'Ekadashi', 'D:\\Projects\\02_Ekadashi\\AppProject');
    store = ensureAssistantProject(store, 'saved-2', 'Ekadashi', 'D:/Projects/_import_test_scratch/');
    store = ensureAssistantProject(store, 'saved-3', 'Harbour', 'D:/Projects/Harbour');
    // Harbour was written to first, the scratch copy of Ekadashi a day later, so the scratch copy is listed before Harbour.
    store = updateAssistantThread(store, 'saved-3', store.projects['saved-3'].threads[0].id, { draft: 'x' });
    setClock('2026-11-11T10:00:00.000Z');
    store = updateAssistantThread(store, 'saved-2', store.projects['saved-2'].threads[0].id, { draft: 'x' });
    const groups = groupAssistantThreads(store, 'saved-1');
    assert.deepEqual(groups.map((group) => [group.label, group.detail]), [['Ekadashi', '02_Ekadashi/AppProject'], ['Ekadashi', 'Projects/_import_test_scratch'], ['Harbour', undefined]]);
  });
});

test('the other projects are listed newest chat first, and the open project stays first', () => {
  const memory = new Map<string, string>();
  const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value); } };
  withClock('2026-11-10T10:00:00.000Z', (setClock) => {
    let store = loadAssistantConversationStore(storage);
    for (const [id, label] of [['saved-open', 'Open'], ['saved-a', 'Alpha'], ['saved-b', 'Bravo'], ['saved-c', 'Charlie']]) store = ensureAssistantProject(store, id, label, `D:/Projects/${label}`);
    const write = (id: string) => { store = updateAssistantThread(store, id, store.projects[id].threads[0].id, { draft: id }); };
    const order = () => groupAssistantThreads(store, 'saved-open').map((group) => group.id);
    write('saved-a');
    setClock('2026-11-10T10:00:01.000Z'); write('saved-b');
    setClock('2026-11-10T10:00:02.000Z'); write('saved-c');
    assert.deepEqual(order(), ['saved-open', 'saved-c', 'saved-b', 'saved-a']);
    // Writing to an older project moves it to the top of the others, not above the open project.
    setClock('2026-11-10T10:00:03.000Z'); write('saved-a');
    assert.deepEqual(order(), ['saved-open', 'saved-a', 'saved-c', 'saved-b']);
    // Updates at the very same moment keep the order the projects were added in.
    setClock('2026-11-10T10:00:04.000Z'); write('saved-b'); write('saved-c');
    assert.deepEqual(order(), ['saved-open', 'saved-b', 'saved-c', 'saved-a']);
  });
});

test('a write to the store is announced so other panels can reload', () => {
  const memory = new Map<string, string>();
  const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value); } };
  const seen: Array<string | undefined> = [];
  const previousWindow = (globalThis as any).window;
  (globalThis as any).window = { dispatchEvent: (event: any) => { seen.push(event.type === 'assistant-conversations-changed' ? event.detail?.origin : 'other'); return true; } };
  try {
    const store = loadAssistantConversationStore(storage);
    saveAssistantConversationStore(storage, store, 'panel-a');
    saveAssistantConversationStore(storage, store);
  } finally {
    (globalThis as any).window = previousWindow;
  }
  assert.deepEqual(seen, ['panel-a', undefined]);
});

test('deleting chats: one chat, a whole project, and the open project keeps a place to write', () => {
  const memory = new Map<string, string>();
  const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value); } };
  let store = ensureAssistantProject(loadAssistantConversationStore(storage), 'saved-open', 'Open project');
  store = ensureAssistantProject(store, 'saved-other', 'Other project');
  store = createAssistantThread(store, 'saved-other', 'Second');
  const [second, first] = store.projects['saved-other'].threads;

  // One of two chats in another project: the other stays.
  store = deleteAssistantThread(store, 'saved-other', second.id, 'saved-open');
  assert.deepEqual(store.projects['saved-other'].threads.map((thread) => thread.id), [first.id]);
  assert.equal(store.projects['saved-other'].activeThreadId, first.id);

  // Its last chat: the project leaves the list.
  store = deleteAssistantThread(store, 'saved-other', first.id, 'saved-open');
  assert.equal(store.projects['saved-other'], undefined);

  // The open project's only chat is replaced by an empty one.
  const only = store.projects['saved-open'].threads[0];
  store = updateAssistantThread(store, 'saved-open', only.id, { draft: 'keep?' });
  store = deleteAssistantThread(store, 'saved-open', only.id, 'saved-open');
  assert.equal(store.projects['saved-open'].threads.length, 1);
  assert.notEqual(store.projects['saved-open'].threads[0].id, only.id);
  assert.equal(store.projects['saved-open'].threads[0].draft, '');

  // Deleting a whole project's chats: removed elsewhere, reset to one empty chat when it is the open project.
  store = ensureAssistantProject(store, 'saved-third', 'Third');
  store = deleteAssistantProject(store, 'saved-third', 'saved-open');
  assert.equal(store.projects['saved-third'], undefined);
  store = createAssistantThread(store, 'saved-open', 'Another');
  store = deleteAssistantProject(store, 'saved-open', 'saved-open');
  assert.equal(store.projects['saved-open'].threads.length, 1);
  // Unknown ids change nothing.
  assert.equal(deleteAssistantThread(store, 'nope', 'x', 'saved-open'), store);
});

test('cleanup lists every other project with its folder, and removes several at once but never the open one', () => {
  const memory = new Map<string, string>();
  const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value); } };
  let store = ensureAssistantProject(loadAssistantConversationStore(storage), 'saved-open', 'Open project', 'D:/Open');
  store = ensureAssistantProject(store, 'saved-kept', 'Still there', 'D:/Kept');
  store = ensureAssistantProject(store, 'saved-gone', 'Deleted project', 'D:/Gone');
  store = ensureAssistantProject(store, 'saved-old', 'Older entry without a folder');
  store = ensureAssistantProject(store, 'unsaved-1', 'Untitled project');
  store = createAssistantThread(store, 'saved-gone', 'Second chat');

  const candidates = listAssistantCleanupCandidates(store, 'saved-open', (id) => (id === 'saved-old' ? 'D:/Old' : undefined));
  assert.deepEqual(candidates.map((entry) => [entry.id, entry.path, entry.chats]), [
    ['saved-kept', 'D:/Kept', 1], ['saved-gone', 'D:/Gone', 2], ['saved-old', 'D:/Old', 1], ['unsaved-1', undefined, 1],
  ]);

  // The caller found the folder of one gone and one never saved; the open project is passed by mistake too.
  const cleaned = deleteAssistantProjects(store, ['saved-gone', 'unsaved-1', 'saved-open'], 'saved-open');
  assert.deepEqual(Object.keys(cleaned.projects).sort(), ['saved-kept', 'saved-old', 'saved-open']);
  assert.equal(cleaned.projects['saved-open'].threads.length, 1);
  assert.equal(deleteAssistantProjects(store, [], 'saved-open'), store);
});
