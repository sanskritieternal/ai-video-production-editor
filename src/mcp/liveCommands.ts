/**
 * Live commands: page components register handlers for UI-local state (an
 * export queue, the Fusion comp being edited, the photo layer stack …) while
 * they are mounted. MCP tools invoke them by name; if the page is not open,
 * the tool opens it and waits briefly for the handler to appear.
 */
import type { Workspace } from '../types';

type LiveHandler = (args: Record<string, unknown>) => unknown | Promise<unknown>;

/** A page that was just opened gets this long to show what its first effects set up, before a command reads it. */
const OPEN_SETTLE_MS = 50;

const handlers = new Map<string, LiveHandler>();
const waiters = new Map<string, Array<() => void>>();

/** Why a page cannot be opened now (it is hidden in the current UI mode), or null when it can. The app sets it. */
type WorkspaceGate = (workspace: Workspace) => string | null;
let workspaceGate: WorkspaceGate | null = null;

export function setWorkspaceGate(gate: WorkspaceGate | null): void {
  workspaceGate = gate;
}

export function registerLiveCommand(name: string, handler: LiveHandler): () => void {
  handlers.set(name, handler);
  (waiters.get(name) ?? []).forEach((resolve) => resolve());
  waiters.delete(name);
  return () => {
    if (handlers.get(name) === handler) handlers.delete(name);
  };
}

/** React helper: register several commands for the lifetime of a component. */
export function registerLiveCommands(map: Record<string, LiveHandler>): () => void {
  const disposers = Object.entries(map).map(([name, handler]) => registerLiveCommand(name, handler));
  return () => disposers.forEach((dispose) => dispose());
}

export function hasLiveCommand(name: string): boolean {
  return handlers.has(name);
}

export async function invokeLiveCommand(
  name: string,
  args: Record<string, unknown>,
  options: { openWorkspace?: () => void; workspace?: Workspace; timeoutMs?: number } = {},
): Promise<unknown> {
  if (!handlers.has(name)) {
    // A hidden page would be opened, sent straight back and never register: say why instead of waiting (APP-723).
    const refusal = options.workspace ? workspaceGate?.(options.workspace) : null;
    if (refusal) throw new Error(refusal);
    options.openWorkspace?.();
    // openWorkspace can itself cause the handler to register synchronously (e.g. a nested
    // invokeLiveCommand call that mounts the component right away) — register would then
    // resolve the waiters list before this call has pushed its own resolver onto it, so
    // re-check here instead of unconditionally committing to the wait below.
    if (!handlers.has(name)) await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Command "${name}" is not available${options.workspace ? ` (open the ${options.workspace} page)` : ''}.`)), options.timeoutMs ?? 4000);
      const list = waiters.get(name) ?? [];
      list.push(() => {
        clearTimeout(timer);
        resolve();
      });
      waiters.set(name, list);
    });
    // A page registers from an effect of its first render. Whatever its other first effects set (the saved model, for
    // example) is not rendered yet, so a command run right now would read first-render values.
    await new Promise((resolve) => setTimeout(resolve, OPEN_SETTLE_MS));
  }
  const handler = handlers.get(name);
  if (!handler) throw new Error(`Command "${name}" is not available.`);
  return handler(args);
}
