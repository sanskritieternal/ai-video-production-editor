// Typed ports for Node Space (audit D-018). Before this the ports were named ("image", "prompt") but not typed, so a video could be
// wired into a prompt input in the editor and only fail when the graph ran. Each output says what it makes and each input says what it takes;
// a connection is allowed when they share a type. Pure data and functions; the editor and the agent tools both use them.
import type { NodeKind } from './nodeSpaceBlueprints.ts';

export type PortType = 'text' | 'image' | 'video' | 'audio';

/** What the node produces when it runs. An Image In node holds a picture or a clip, so it can be either. */
export const OUTPUT_TYPES: Record<NodeKind, PortType[] | null> = {
  prompt: ['text'], camera: ['text'], imageInput: ['image', 'video'], model: ['image'], sampler: ['image'], output: null, video: ['video'],
  upscale: ['image', 'video'], filter: ['image', 'video'], chroma: ['image', 'video'], blend: ['image', 'video'],
  sketch: ['image'], openpose: ['image'], depth: ['image'], faceRestore: ['image'], bgRemove: ['image'],
  rife: ['video'], music: ['audio'], sfx: ['audio'], llm: ['text'],
};

/** What each input takes, by the id of its handle. */
export const INPUT_TYPES: Record<NodeKind, Record<string, PortType[]>> = {
  prompt: { text: ['text'] },
  camera: { prompt: ['text'] },
  imageInput: {},
  model: { prompt: ['text'], image: ['image'] },
  sampler: { model: ['image'], prompt: ['text'] },
  output: { image: ['image', 'video', 'audio'] },
  video: { image: ['image'], prompt: ['text'] },
  upscale: { image: ['image', 'video'] },
  filter: { image: ['image', 'video'] },
  chroma: { image: ['image', 'video'] },
  blend: { base: ['image', 'video'], overlay: ['image', 'video'] },
  sketch: { image: ['image'] }, openpose: { image: ['image'] }, depth: { image: ['image'] }, faceRestore: { image: ['image'] }, bgRemove: { image: ['image'] },
  rife: { video: ['video'] },
  music: { video: ['video'], prompt: ['text'] },
  sfx: { video: ['video'], prompt: ['text'] },
  llm: { prompt: ['text'] },
};

/** Inputs a node cannot run without. */
export const REQUIRED_INPUTS: Partial<Record<NodeKind, string[]>> = {
  model: ['prompt'], sampler: ['model'], output: ['image'], video: ['image'], upscale: ['image'], filter: ['image'], chroma: ['image'],
  blend: ['base', 'overlay'], sketch: ['image'], openpose: ['image'], depth: ['image'], faceRestore: ['image'], bgRemove: ['image'],
  rife: ['video'], music: ['video'], sfx: ['video'], llm: ['prompt'],
};

const names: Record<PortType, string> = { text: 'text', image: 'a picture', video: 'a video', audio: 'sound' };
const describe = (types: PortType[]) => types.map((type) => names[type]).join(' or ');

export type ConnectionCheck = { ok: boolean; reason?: string };

/** Whether an output of `sourceKind` may be wired into input `targetHandle` of `targetKind`. */
export const checkConnection = (sourceKind: string, targetKind: string, targetHandle: string | null | undefined): ConnectionCheck => {
  const produces = OUTPUT_TYPES[sourceKind as NodeKind];
  if (produces === undefined) return { ok: false, reason: `Unknown node type "${sourceKind}".` };
  if (produces === null) return { ok: false, reason: `A ${sourceKind} node has no output to connect.` };
  const inputs = INPUT_TYPES[targetKind as NodeKind];
  if (!inputs) return { ok: false, reason: `Unknown node type "${targetKind}".` };
  const handle = targetHandle ?? '';
  const accepts = inputs[handle];
  if (!accepts) return { ok: false, reason: `A ${targetKind} node has no input called "${handle}".` };
  if (produces.some((type) => accepts.includes(type))) return { ok: true };
  return { ok: false, reason: `This input takes ${describe(accepts)}, but a ${sourceKind} node makes ${describe(produces)}.` };
};

export type GraphNodeLike = { id: string; type?: string; data?: { label?: string } };
export type GraphEdgeLike = { source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null };

const labelOf = (node: GraphNodeLike) => node.data?.label || node.type || node.id;

/** Problems in a saved or edited graph: wrong-typed connections, two connections into one input, inputs missing, loops. */
export const findGraphPortIssues = (nodes: GraphNodeLike[], edges: GraphEdgeLike[]): string[] => {
  const issues: string[] = [];
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const seen = new Map<string, number>();
  for (const edge of edges) {
    const source = byId.get(edge.source);
    const target = byId.get(edge.target);
    if (!source || !target) continue;
    const check = checkConnection(source.type ?? '', target.type ?? '', edge.targetHandle);
    if (!check.ok) issues.push(`${labelOf(source)} to ${labelOf(target)}: ${check.reason ?? 'These ports do not fit.'}`);
    const key = `${edge.target}:${edge.targetHandle ?? ''}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  for (const [key, count] of seen) {
    if (count < 2) continue;
    const [targetId, handle] = [key.slice(0, key.lastIndexOf(':')), key.slice(key.lastIndexOf(':') + 1)];
    const target = byId.get(targetId);
    if (target) issues.push(`${labelOf(target)} has ${count} connections into its "${handle}" input; an input takes one.`);
  }
  for (const node of nodes) {
    const required = REQUIRED_INPUTS[node.type as NodeKind] ?? [];
    for (const handle of required) {
      if (!edges.some((edge) => edge.target === node.id && edge.targetHandle === handle)) issues.push(`${labelOf(node)} needs something connected to its "${handle}" input.`);
    }
  }
  // A loop can never finish: find one by following edges.
  const next = new Map<string, string[]>();
  edges.forEach((edge) => { if (byId.has(edge.source) && byId.has(edge.target)) next.set(edge.source, [...(next.get(edge.source) ?? []), edge.target]); });
  const state = new Map<string, 1 | 2>();
  let loopAt: string | null = null;
  const visit = (id: string): void => {
    if (loopAt) return;
    state.set(id, 1);
    for (const to of next.get(id) ?? []) {
      if (state.get(to) === 1) { loopAt = to; return; }
      if (!state.has(to)) visit(to);
    }
    state.set(id, 2);
  };
  for (const node of nodes) if (!state.has(node.id)) visit(node.id);
  if (loopAt) issues.push(`The graph loops back on itself at ${labelOf(byId.get(loopAt)!)}; a node cannot depend on its own result.`);
  return issues;
};
