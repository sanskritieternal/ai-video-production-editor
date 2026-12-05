/**
 * MCP tools: Nodes (Create › Nodes), the AI node graph (prompt → model →
 * sampler → output, video, upscale, filters, keying, blend, pose, depth,
 * face restore, background removal, RIFE, music/SFX, LLM). Editing, templates,
 * layout and Run go through the page; the saved graph can be read without it.
 */
import { endpointNodeModels, findUnknownNodeModels, migrateNodeModels, NODE_MODELS, nodeModelLabel, findNodeModel } from '../../data/nodeModelIds.ts';
import { NODE_PORTS, quickTemplateOptions } from '../../data/nodeSpaceBlueprints.ts';
import type { NodeGraphState } from '../../types';
import { createLivePageModule } from '../livePageTools.ts';
import { getExtra } from '../projectExtras.ts';
import { registerStudioToolModule } from '../toolModules.ts';

const nodeId = { type: 'string' as const, description: 'Node id, e.g. "model-1".' };
const NODE_TYPES = Object.keys(NODE_PORTS);
const nodeFields = {
  label: { type: 'string' as const },
  value: { type: 'string' as const, description: 'Prompt text (prompt/llm/music/sfx) or image/video URL (Image In).' },
  selected: { type: 'string' as const, description: 'Chosen model/option (model, video, upscale, sampler, music …). A model takes its id or its label (catalogs.models in nodes_get_state); the node stores the id.' },
  params: { type: 'object' as const, description: 'Node parameters merged into the existing ones, e.g. {"aspectRatio":"16:9"}, {"scale":4}, filter sliders, {"keyColor":"#00ff00","tolerance":40}, {"mode":"screen","opacity":0.6}, {"systemPrompt":"…"}.' },
};

const pageModule = createLivePageModule({
  id: 'nodes',
  label: 'Create: Nodes',
  prefix: 'nodes_',
  ns: 'nodes',
  workspace: 'NODES',
  pageName: 'Nodes',
  settingsHelp: 'Keys: executionMode local|cloud|hybrid, safetyMode draft|review|locked (both labels only), paletteSearch, activePaletteGroup, librarySearch.',
  actions: [
    { name: 'add_node', description: `Add a node (palette "Add"). Types: ${NODE_TYPES.join(', ')}. Optional position and initial fields.`, parameters: { type: { type: 'string', enum: NODE_TYPES }, x: { type: 'number' }, y: { type: 'number' }, ...nodeFields }, required: ['type'] },
    { name: 'update_node', description: 'Change a node: label, value (prompt text / image URL), selected model/option, params, position (the inline editors).', parameters: { nodeId, ...nodeFields, x: { type: 'number' }, y: { type: 'number' } }, required: ['nodeId'] },
    { name: 'select_node', description: 'Select a node (Inspector); empty clears the selection.', parameters: { nodeId } },
    { name: 'duplicate_node', description: 'Duplicate a node (Inspector › Duplicate).', parameters: { nodeId }, required: ['nodeId'] },
    { name: 'delete_node', description: 'Delete a node and its connections (Inspector › Delete / Delete key).', parameters: { nodeId }, required: ['nodeId'], destructive: true },
    {
      name: 'connect',
      description: 'Connect an output to an input. Handles default to the source output and the first target input; ports per type are in nodes_get_state catalogs.nodeTypes[].ports.',
      parameters: { source: nodeId, target: nodeId, sourceHandle: { type: 'string' }, targetHandle: { type: 'string' } },
      required: ['source', 'target'],
    },
    { name: 'disconnect', description: 'Remove a connection (edge id from nodes_get_state).', parameters: { edgeId: { type: 'string' } }, required: ['edgeId'], destructive: true },
    { name: 'insert_template', description: `Insert a blueprint: ${quickTemplateOptions.map((option) => option.id).join(', ')}.`, parameters: { templateId: { type: 'string', enum: quickTemplateOptions.map((option) => option.id) } }, required: ['templateId'] },
    { name: 'auto_layout', description: 'Auto space: arrange the graph left to right.' },
    { name: 'use_library_asset', description: 'Put a library asset into an Image In node.', parameters: { nodeId, assetId: { type: 'string' } }, required: ['nodeId', 'assetId'] },
    { name: 'link_shot', description: 'Link a node to a storyboard shot by shotId (or the shot number); pass neither to remove the link. Shots are listed in info.shots of nodes_get_state. Nothing is copied by linking.', parameters: { nodeId, shotId: { type: 'string' }, shot: { type: 'number', description: 'Shot number, used when no shotId is given.' } }, required: ['nodeId'] },
    { name: 'send_to_shot', description: 'Send the latest picture or video of a linked node to its shot (Inspector › Send result to shot): adds a new image or video version and selects it; earlier versions stay. Run the graph first.', parameters: { nodeId }, required: ['nodeId'] },
    { name: 'run', description: 'Run graph: evaluate every end node; model, video, upscale, pose, depth, face, background, RIFE, music, SFX and LLM nodes call paid providers (no cost preview). Media results go to the media bin; texts are in info.runTextResults.', cost: 'paid' },
  ],
});

pageModule.tools.unshift({
  name: 'nodes_get_graph',
  description: 'Read the saved node graph of the project (nodes with type, position, label, value, selected model id with selectedLabel, params including a linked params.shotId; edges with handles) without opening the Nodes page.',
  parameters: { type: 'object', properties: {} },
  handler: (_args, ctx) => {
    const saved = getExtra(ctx, 'nodeGraph') as NodeGraphState | null | undefined;
    const nodes = migrateNodeModels(saved?.nodes ?? []);
    const graph = saved
      ? { ...saved, nodes: nodes.map((node) => (findNodeModel(node.data?.selected) ? { ...node, data: { ...node.data, selectedLabel: nodeModelLabel(node.data.selected) } } : node)) }
      : null;
    return {
      graph,
      nodeTypes: NODE_PORTS,
      models: [
        ...NODE_MODELS.map(({ id, label, provider, kind }) => ({ id, label, provider, kind })),
        ...(['model', 'video'] as const).flatMap((type) => endpointNodeModels(type).map((entry) => ({ ...entry, provider: 'Custom endpoint', kind: type === 'model' ? 'image' : 'video' }))),
      ],
      unknownModels: findUnknownNodeModels(nodes),
      templates: quickTemplateOptions.map(({ id, label }) => ({ id, label })),
    };
  },
});

export const NODES_TOOL_MODULE = pageModule;
registerStudioToolModule(NODES_TOOL_MODULE);
