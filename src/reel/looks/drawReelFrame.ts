import { drawBoldType } from './boldType.ts';
import { drawPaperNotes } from './paperNotes.ts';
import type { Ctx, ReelFrameInput } from './sceneKit.ts';

export type { ReelFrameInput } from './sceneKit.ts';

/** Draws one frame of a reel. Same code for the preview (browser canvas) and the export (@napi-rs/canvas). */
export const drawReelFrame = (ctx: Ctx, input: ReelFrameInput): void => {
  if (input.look === 'bold-type') drawBoldType(ctx, input);
  else drawPaperNotes(ctx, input);
};
