/** Turns the registered tool modules into the list the MCP page shows. Pure, so the tests run in plain Node. */
import type { StudioToolModule } from '../mcp/toolModules';

export type McpToolRow = {
  name: string;
  description: string;
  writes: boolean;
  paid: boolean;
  destructive: boolean;
};

export type McpToolGroup = { id: string; label: string; tools: McpToolRow[] };

export type McpFlagFilter = 'all' | 'read' | 'writes' | 'paid' | 'destructive';

type Declaration = { name?: string; description?: string };

/**
 * `other` are the tools App.tsx publishes outside the modules (assistant and project tools). They
 * carry no flags, so they are listed in their own group and marked as unflagged by the page.
 */
export function buildMcpCatalog(modules: StudioToolModule[], other: Declaration[] = []): McpToolGroup[] {
  const groups: McpToolGroup[] = modules.map((module) => ({
    id: module.id,
    label: module.label,
    tools: module.tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      writes: Boolean(tool.writes),
      paid: tool.cost === 'paid',
      destructive: Boolean(tool.destructive),
    })),
  }));
  const seen = new Set(groups.flatMap((group) => group.tools.map((tool) => tool.name)));
  const extra: McpToolRow[] = [];
  for (const declaration of other) {
    if (!declaration.name || seen.has(declaration.name)) continue;
    seen.add(declaration.name);
    extra.push({ name: declaration.name, description: declaration.description || '', writes: false, paid: false, destructive: false });
  }
  if (extra.length) groups.push({ id: ASSISTANT_GROUP_ID, label: 'Assistant and project tools', tools: extra });
  return groups
    .map((group) => ({ ...group, tools: [...group.tools].sort((a, b) => a.name.localeCompare(b.name)) }))
    .sort((a, b) => Number(a.id === ASSISTANT_GROUP_ID) - Number(b.id === ASSISTANT_GROUP_ID) || a.label.localeCompare(b.label));
}

export const ASSISTANT_GROUP_ID = 'assistant';

export function filterMcpCatalog(groups: McpToolGroup[], query: string, flag: McpFlagFilter = 'all'): McpToolGroup[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return groups
    .map((group) => ({
      ...group,
      tools: group.tools.filter((tool) => {
        // The assistant group carries no flags, so it only appears in the unfiltered view.
        if (flag !== 'all' && group.id === ASSISTANT_GROUP_ID) return false;
        if (flag === 'read' && (tool.writes || tool.paid || tool.destructive)) return false;
        if (flag === 'writes' && !tool.writes) return false;
        if (flag === 'paid' && !tool.paid) return false;
        if (flag === 'destructive' && !tool.destructive) return false;
        const text = `${group.label} ${tool.name} ${tool.description}`.toLowerCase();
        return words.every((word) => text.includes(word));
      }),
    }))
    .filter((group) => group.tools.length > 0);
}
