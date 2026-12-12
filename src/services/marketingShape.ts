// The shape of a marketing picture (APP-734). A marketing asset keeps its shape as the id of a preset ("square-1x1", "portrait-9x16",
// "banner-16x3") or, for older assets, as a ratio ("2:3"). The generator needs a ratio. It was handed the id as if it were one, an
// endpoint could not read it, and square, 9:16 and banner pictures all came out 16:9. Pure functions, no screen needed.

import { ASPECT_RATIO_PRESETS } from '../data/extraAssetTypes.ts';

/** The ratios every image model in the app takes. */
export const COMMON_MODEL_RATIOS: readonly string[] = ['16:9', '9:16', '4:3', '3:4', '1:1'];

/** "2:3" or "2.39:1" as a number (width over height), or null when it is not a ratio. */
export const parseRatio = (text: string | undefined | null): number | null => {
  const match = /^\s*(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)\s*$/.exec(String(text ?? ''));
  if (!match) return null;
  const width = Number(match[1]);
  const height = Number(match[2]);
  return width > 0 && height > 0 ? width / height : null;
};

/** The ratio text of a saved shape: a ratio stays as it is, a preset id gives its ratio, anything else is 16:9. */
export const shapeRatioText = (value: string | undefined | null): string => {
  const text = String(value ?? '').trim();
  if (parseRatio(text) !== null) return text.replace(/\s+/g, '');
  const preset = ASPECT_RATIO_PRESETS.find((entry) => entry.id === text);
  return preset ? preset.ratio : '16:9';
};

/** The offered ratio closest to the target, measured in proportion (a 4:1 is as far from 2:1 as 2:1 is from 1:1). */
export const nearestRatio = (target: number, offered: readonly string[]): string => {
  const candidates = offered.filter((entry) => parseRatio(entry) !== null);
  if (candidates.length === 0) return '16:9';
  return candidates.reduce((best, entry) => (
    Math.abs(Math.log(parseRatio(entry)! / target)) < Math.abs(Math.log(parseRatio(best)! / target)) ? entry : best
  ));
};

export type MarketingShape = {
  /** The exact shape the picture must end up with, as text ("16:3"). */
  ratio: string;
  /** The same as a number. */
  number: number;
  /** The ratio to ask the model for: the closest one it offers. */
  model: string;
  /** True when the model's shape differs from the wanted one, so the picture is trimmed to fit afterwards. */
  needsCrop: boolean;
};

export const marketingShape = (value: string | undefined | null, offered: readonly string[] = COMMON_MODEL_RATIOS): MarketingShape => {
  const ratio = shapeRatioText(value);
  const number = parseRatio(ratio) ?? 16 / 9;
  const model = nearestRatio(number, offered);
  return { ratio, number, model, needsCrop: Math.abs((parseRatio(model) ?? number) - number) / number > 0.005 };
};

/** True when a picture of this size is not the wanted shape (more than 1% off), so it should be trimmed. */
export const isOffShape = (width: number, height: number, targetNumber: number): boolean => height > 0 && Math.abs(width / height - targetNumber) / targetNumber > 0.01;
