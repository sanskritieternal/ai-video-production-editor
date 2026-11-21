/**
 * Agent tool for ScriptFlow's "Assemble rough cut": scenes of media already in the project become a first
 * edit after what is on the Timeline (clips fitted to their narration, narration, subtitles, music bed).
 */
import { registerStudioToolModule, type StudioTool } from '../toolModules.ts';
import { applyRoughCut, describeResult, planRoughCut, timelineEnd, type RoughCutScene } from '../../services/roughCut.ts';
import type { MediaItem } from '../../types';

/** A transparent image for text clips; a 1×1 PNG when no canvas is available (tests, tool runs without a page). */
const TRANSPARENT_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const textMedia = (name: string, duration: number): MediaItem => ({
  id: `text-overlay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name, type: 'image', url: TRANSPARENT_PNG, source: 'generated', duration, generatedBy: 'Rough cut subtitles',
});

const tools: StudioTool[] = [
  {
    name: 'scriptflow_assemble',
    description: 'Assembles a rough cut from scenes of media already in the Media Bin, placed after everything on the Timeline: each scene lasts as long as its narration (+0.4 s), its clip is trimmed or slowed (never below half speed) to fit, the narration goes on a free audio track, subtitles are timed from the scene text, an optional music bed loops quietly under the cut, and scenes can cross-fade. Returns what was placed and any warnings (for example a clip too short for its narration).',
    writes: true,
    parameters: {
      type: 'object',
      properties: {
        scenes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              text: { type: 'string', description: 'Narration text; used for subtitles' },
              videoMediaId: { type: 'string' },
              voiceMediaId: { type: 'string' },
            },
          },
        },
        subtitles: { type: 'boolean', description: 'Default true' },
        musicMediaId: { type: 'string', description: 'Audio media for a quiet music bed' },
        crossFade: { type: 'number', minimum: 0, maximum: 2, description: 'Seconds; default 0.5, 0 for straight cuts' },
        dryRun: { type: 'boolean', description: 'Only return the plan' },
      },
      required: ['scenes'],
    },
    handler: async (args, ctx) => {
      if (!Array.isArray(args.scenes) || !args.scenes.length) throw new Error('Give at least one scene.');
      const state = ctx.getState();
      const media = (id: unknown) => {
        if (typeof id !== 'string' || !id) return null;
        const found = state.mediaItems.find((item) => item.id === id);
        if (!found) throw new Error(`Media item "${id}" is not in the Media Bin.`);
        return found;
      };
      const scenes: RoughCutScene[] = (args.scenes as Array<Record<string, unknown>>).map((scene, index) => ({
        label: typeof scene.label === 'string' && scene.label ? scene.label : `Scene ${index + 1}`,
        text: typeof scene.text === 'string' ? scene.text : '',
        video: media(scene.videoMediaId),
        voice: media(scene.voiceMediaId),
      }));
      const options = {
        clips: true, voice: true, subtitles: args.subtitles !== false,
        crossFade: typeof args.crossFade === 'number' ? Math.max(0, Math.min(2, args.crossFade)) : 0.5,
        music: media(args.musicMediaId),
      };
      const plan = planRoughCut(scenes, options, timelineEnd(state.timelineClips));
      if (args.dryRun === true) {
        return { start: plan.start, end: plan.end, warnings: plan.warnings, scenes: plan.scenes.map((scene) => ({ label: scene.label, start: scene.start, length: scene.length, speed: scene.video?.speed, subtitles: scene.subtitles.length })) };
      }
      const result = applyRoughCut(ctx, plan, options, textMedia);
      return { message: describeResult(result), ...result };
    },
  },
];

registerStudioToolModule({ id: 'rough-cut', label: 'ScriptFlow: Assemble rough cut', tools });
