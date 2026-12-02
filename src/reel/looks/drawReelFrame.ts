import { drawBoldType } from './boldType.ts';
import { drawPaperNotes } from './paperNotes.ts';
import { drawDataLook, getDataLook } from './dataLooks.ts';
import { drawStage } from './stage.ts';
import type { Ctx, ReelFrameInput } from './sceneKit.ts';

export type { ReelFrameInput } from './sceneKit.ts';

const hexOk = (value: string | undefined): value is string => !!value && /^#[0-9a-f]{6}$/i.test(value);

/** The colour a word card takes in each look: the look's highlight (the brand colour where the look uses it). */
export const stageAccent = (input: ReelFrameInput): string => {
  const data = getDataLook(input.look);
  if (data) return data.id === 'brand-bar' ? '#ffffff' : (hexOk(input.brand) ? input.brand : data.accent);
  return '#ffd54a';
};

/** Draws one frame of a reel. Same code for the preview (browser canvas) and the export (@napi-rs/canvas). */
export const drawReelFrame = (ctx: Ctx, input: ReelFrameInput): void => {
  const data = getDataLook(input.look);
  if (data) drawDataLook(ctx, input, data);
  else if (input.look === 'bold-type') drawBoldType(ctx, input);
  else drawPaperNotes(ctx, input);
  drawStage(ctx, input, stageAccent(input));
};
