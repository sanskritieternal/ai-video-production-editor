/**
 * MCP tools: playback and the render cache of the Edit page (playback_*), plan 89 stage 6.
 *
 * The render cache draws a section of the timeline once, writes it to an H.264 file and plays that file in the Program monitor until
 * something in the section changes. The cache and the proxy copies live in the desktop app; the tools say so when it is not there.
 * The export never reads the cache and always uses the original files. Playback resolution itself stays with
 * timeline_set_playback_resolution.
 */
import { invokeLiveCommand } from '../liveCommands.ts';
import { registerStudioToolModule, type StudioToolContext, type StudioToolModule } from '../toolModules.ts';
import type { Workspace } from '../../types.ts';

/** Live command names (registered by EditWorkspace while it is open). */
export const PLAYBACK_LIVE = {
    status: 'playback.status',
    setCache: 'playback.cache.set',
    render: 'playback.render',
    cancel: 'playback.render.cancel',
    clear: 'playback.cache.clear',
    setLimit: 'playback.cache.limit',
    proxies: 'playback.proxies',
} as const;

const openEdit = (ctx: StudioToolContext) => ({ openWorkspace: () => ctx.actions.setActiveWorkspace('EDIT'), workspace: 'EDIT' as Workspace });
const live = (name: string, args: Record<string, unknown>, ctx: StudioToolContext) =>
    invokeLiveCommand(name, args, openEdit(ctx)).then((value) => (value && typeof value === 'object' ? value as Record<string, unknown> : { value }));

const timeOrNull = (args: Record<string, unknown>, key: string): number | null | undefined => {
    const value = args[key];
    if (value === undefined) return undefined;
    if (value === null || value === '') return null;
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) throw new Error(`${key} must be a time in seconds, 0 or more.`);
    return n;
};

export const PLAYBACK_TOOL_MODULE: StudioToolModule = {
    id: 'playback',
    label: 'Playback & Render Cache (Edit)',
    tools: [
        {
            name: 'playback_status',
            description: 'Playback state of the Edit page: whether the render cache is on, every section of the timeline with its status (light, heavy, rendered, rendering, queued) and cost, the cache size and limit, the render in progress, and the proxy switch. Desktop app only for the cache; a browser reports available=false.',
            parameters: { type: 'object', properties: {} },
            handler: (_args, ctx) => live(PLAYBACK_LIVE.status, {}, ctx),
        },
        {
            name: 'playback_set_render_cache',
            description: 'Turn the render cache on or off for playback. On: a section that has a rendered file plays from the file instead of being drawn live (sound stays live). Off: everything is drawn live. Rendered files are kept either way; the export never uses them.',
            parameters: { type: 'object', properties: { enabled: { type: 'boolean' } }, required: ['enabled'] },
            handler: (args, ctx) => {
                if (typeof args.enabled !== 'boolean') throw new Error('enabled must be true or false.');
                return live(PLAYBACK_LIVE.setCache, { enabled: args.enabled }, ctx);
            },
        },
        {
            name: 'playback_render_range',
            description: 'Queue the sections that touch a time range for rendering into the cache. Range = in/out in seconds, or the program In/Out marks when not given, or the whole sequence when no marks are set. heavyOnly=true renders only the sections that are too slow to draw live. Returns how many sections were queued (those already rendered or waiting are skipped). Renders run one after the other; poll playback_status.',
            parameters: { type: 'object', properties: { in: { type: 'number', minimum: 0 }, out: { type: 'number', minimum: 0 }, heavyOnly: { type: 'boolean' } } },
            handler: (args, ctx) => {
                const rangeIn = timeOrNull(args, 'in');
                const rangeOut = timeOrNull(args, 'out');
                if (typeof rangeIn === 'number' && typeof rangeOut === 'number' && rangeOut <= rangeIn) throw new Error('out must be after in.');
                return live(PLAYBACK_LIVE.render, { mode: args.heavyOnly === true ? 'heavy' : 'range', in: rangeIn, out: rangeOut }, ctx);
            },
        },
        {
            name: 'playback_render_all',
            description: 'Queue every section of the sequence for rendering into the cache (all, or only the heavy ones with heavyOnly=true), whatever the In/Out marks are.',
            parameters: { type: 'object', properties: { heavyOnly: { type: 'boolean' } } },
            handler: (args, ctx) => live(PLAYBACK_LIVE.render, { mode: args.heavyOnly === true ? 'heavy' : 'all', in: null, out: null, ignoreMarks: true }, ctx),
        },
        {
            name: 'playback_render_cancel',
            description: 'Stop the section being rendered and empty the render queue. Files that are finished stay in the cache.',
            parameters: { type: 'object', properties: {} },
            handler: (_args, ctx) => live(PLAYBACK_LIVE.cancel, {}, ctx),
        },
        {
            name: 'playback_clear_cache',
            description: 'Delete every rendered file of the render cache (cancels a render in progress first). The next playback draws live again. Cannot be undone, but the files can be rendered again.',
            parameters: { type: 'object', properties: {} },
            handler: (_args, ctx) => live(PLAYBACK_LIVE.clear, {}, ctx),
        },
        {
            name: 'playback_set_cache_limit',
            description: 'Size limit of the render cache in gigabytes (0.25 to 500, default 10). When the folder is over the limit the oldest files are removed first.',
            parameters: { type: 'object', properties: { gigabytes: { type: 'number', minimum: 0.25, maximum: 500 } }, required: ['gigabytes'] },
            handler: (args, ctx) => {
                const gigabytes = Number(args.gigabytes);
                if (!Number.isFinite(gigabytes) || gigabytes < 0.25 || gigabytes > 500) throw new Error('gigabytes must be between 0.25 and 500.');
                return live(PLAYBACK_LIVE.setLimit, { gigabytes }, ctx);
            },
        },
        {
            name: 'playback_set_proxies',
            description: 'Proxies for the monitor. use=true/false: the Program monitor plays the smaller proxy copies (true) or the original files (false); the export always uses the originals. make=true: make a proxy for every local video that has none (desktop app; takes a while, the call returns when done). remake=true: replace the older proxies (made without a key frame every 12 frames) with new ones, then delete the old files that nothing reads; same as Remake proxies in the Playback menu.',
            writes: true,
            parameters: { type: 'object', properties: { use: { type: 'boolean' }, make: { type: 'boolean' }, remake: { type: 'boolean' } } },
            handler: (args, ctx) => {
                if (args.use === undefined && args.make !== true && args.remake !== true) throw new Error('Pass use (true or false), make=true and/or remake=true.');
                return live(PLAYBACK_LIVE.proxies, { use: typeof args.use === 'boolean' ? args.use : undefined, make: args.make === true, ...(args.remake === true ? { remake: true } : {}) }, ctx);
            },
        },
    ],
};

registerStudioToolModule(PLAYBACK_TOOL_MODULE);
