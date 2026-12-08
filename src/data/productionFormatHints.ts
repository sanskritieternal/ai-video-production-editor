// What a production format suggests beyond the look it adds to prompts: the colour grade and the image and video
// engines it works best with (audit B-032). These are suggestions shown in the Project Hub; they never switch a
// model or a grade for the user, who may have chosen their own AI provider defaults.

import { findModelCapability } from '../services/modelCapabilityRegistry.ts';
import { COLOR_WHEEL_PRESETS } from '../utils/colorWheels.ts';
import type { ProductionFormat } from './productionFormats.ts';

const modelLabel = (id: string): string => findModelCapability(id)?.label || id;

/** The lines for the Project Hub "Tips" box: colour grade, then image engines, then video engines. Empty when the format names none. */
export const formatSuggestionLines = (format: Pick<ProductionFormat, 'colorPresetId' | 'preferredImageModels' | 'preferredVideoModels'>): string[] => {
  const lines: string[] = [];
  const grade = COLOR_WHEEL_PRESETS.find((preset) => preset.id === format.colorPresetId);
  if (grade) lines.push(`Colour grade to start from on the Color page: ${grade.label}.`);
  if (format.preferredImageModels.length) lines.push(`Image engines that suit this format: ${format.preferredImageModels.map(modelLabel).join(', ')}.`);
  if (format.preferredVideoModels.length) lines.push(`Video engines that suit this format: ${format.preferredVideoModels.map(modelLabel).join(', ')}.`);
  return lines;
};
