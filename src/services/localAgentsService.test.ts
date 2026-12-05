import test from 'node:test';
import assert from 'node:assert/strict';

// The service reads window.electron when called; give it a bridge whose events the test drives.
const listeners = new Set<(event: any) => void>();
const answered: any[] = [];
(globalThis as any).window = {
  electron: {
    localAgents: {
      onEvent: (callback: (event: any) => void) => { listeners.add(callback); return () => listeners.delete(callback); },
      answerPermission: async (payload: any) => { answered.push(payload); return { ok: true }; },
    },
  },
};
const emit = (event: any) => listeners.forEach((listener) => listener(event));
const { answerLocalAgentPermission, getPendingLocalAgentPermission, isLocalAgentConnected, onLocalAgentEvent, pickDefaultAssistantBackend } = await import('./localAgentsService.ts');

const request = { type: 'permission', agent: 'claude-code', contextId: 'p1::t1', requestId: 'r1', toolCall: { title: 'Write shots' }, options: [{ optionId: 'allow', name: 'Allow', kind: 'allow_once' }] };

test('a permission request survives the panel that showed it being replaced', () => {
  // The popup is listening when the request arrives...
  const closePopup = onLocalAgentEvent(() => undefined);
  emit(request);
  // ...then the user switches to the full view: the popup unmounts and a new panel mounts.
  closePopup();
  assert.equal(getPendingLocalAgentPermission('claude-code', 'p1::t1')?.requestId, 'r1');
  // Another conversation or agent does not see it.
  assert.equal(getPendingLocalAgentPermission('claude-code', 'p1::t2'), null);
  assert.equal(getPendingLocalAgentPermission('codex', 'p1::t1'), null);
});

test('answering it, or its turn ending, removes it', () => {
  void answerLocalAgentPermission('claude-code', 'r1', 'allow', 'p1::t1');
  assert.deepEqual(answered.at(-1), { agent: 'claude-code', contextId: 'p1::t1', requestId: 'r1', optionId: 'allow' });
  assert.equal(getPendingLocalAgentPermission('claude-code', 'p1::t1'), null);

  emit({ ...request, requestId: 'r2' });
  assert.equal(getPendingLocalAgentPermission('claude-code', 'p1::t1')?.requestId, 'r2');
  emit({ type: 'turn', agent: 'claude-code', contextId: 'p1::t1', phase: 'start' });
  assert.equal(getPendingLocalAgentPermission('claude-code', 'p1::t1')?.requestId, 'r2', 'a turn starting does not drop it');
  emit({ type: 'turn', agent: 'claude-code', contextId: 'p1::t1', phase: 'end' });
  assert.equal(getPendingLocalAgentPermission('claude-code', 'p1::t1'), null);
});

test('a new conversation starts on a backend that can run', () => {
  const agent = (id: string, patch: Record<string, unknown> = {}) => ({ id, label: id, installed: true, binary: 'x', version: '1', adapterAvailable: true, login: 'unknown', loginHint: '', running: false, ...patch }) as any;
  assert.equal(pickDefaultAssistantBackend(true, [agent('claude-code', { login: 'signed-in' })]), 'gemini');
  assert.equal(pickDefaultAssistantBackend(false, [agent('codex'), agent('claude-code', { login: 'signed-in' })]), 'claude-code');
  assert.equal(pickDefaultAssistantBackend(false, [agent('codex', { installed: false }), agent('claude-code', { adapterAvailable: false })]), 'gemini');
  assert.equal(pickDefaultAssistantBackend(false, []), 'gemini');
});

test('a tool call that arrives after its caller stopped waiting is not run', async () => {
  const { registerStudioTools } = await import('./localAgentsService.ts');
  let onCall: ((call: any) => Promise<void>) | undefined;
  const replies: any[] = [];
  (globalThis as any).window.electron.studioTools = {
    register: async () => ({ ok: true, count: 1 }),
    onCall: (callback: any) => { onCall = callback; return () => undefined; },
    reply: (payload: any) => replies.push(payload),
  };
  let runs = 0;
  registerStudioTools([{ name: 'paid_thing' }], { paid_thing: () => { runs += 1; return { ok: true }; } });
  await onCall!({ callId: 'late', name: 'paid_thing', args: {}, expiresAt: Date.now() - 1 });
  assert.equal(runs, 0);
  assert.match(replies[0].error, /was not run/);
  await onCall!({ callId: 'in-time', name: 'paid_thing', args: {}, expiresAt: Date.now() + 60_000 });
  assert.equal(runs, 1);
});

test('an agent counts as a connected provider only when it can run and a sign-in is found', () => {
  const agent = (patch: Record<string, unknown>) => ({ id: 'codex', label: 'Codex', installed: true, binary: 'x', version: '1', adapterAvailable: true, login: 'signed-in', loginHint: '', running: false, ...patch }) as any;
  assert.equal(isLocalAgentConnected(agent({})), true);
  assert.equal(isLocalAgentConnected(agent({ login: 'likely' })), true);
  assert.equal(isLocalAgentConnected(agent({ login: 'unknown' })), false);
  assert.equal(isLocalAgentConnected(agent({ installed: false })), false);
  assert.equal(isLocalAgentConnected(agent({ adapterAvailable: false })), false);
});
