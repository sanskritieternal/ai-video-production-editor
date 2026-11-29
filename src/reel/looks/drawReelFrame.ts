import { drawBoldType } from './boldType.ts';
import { drawPaperNotes } from './paperNotes.ts';
import { drawDataLook, getDataLook } from './dataLooks.ts';
import type { Ctx, ReelFrameInput } from './sceneKit.ts';

export type { ReelFrameInput } from './sceneKit.ts';

/** Draws one frame of a reel. Same code for the preview (browser canvas) and the export (@napi-rs/canvas). */
export const drawReelFrame = (ctx: Ctx, input: ReelFrameInput): void => {
  const data = getDataLook(input.look);
  if (data) drawDataLook(ctx, input, data);
  else if (input.look === 'bold-type') drawBoldType(ctx, input);
  else drawPaperNotes(ctx, input);
};
