/**
 * Pure channel-naming helpers for realtimeCollaborationService.ts, split out so they can be unit
 * tested without pulling in lib/supabase.ts, which transitively imports config/env.ts — a
 * Vite-only module (import.meta.env) that cannot run under plain `node --test`.
 */
const PROJECT_COLLAB_CHANNEL_PREFIX = 'project-collab';

export const normalizeProjectId = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'untitled-project';

export const buildChannelName = (projectId: string) =>
  `${PROJECT_COLLAB_CHANNEL_PREFIX}:${normalizeProjectId(projectId)}`;
