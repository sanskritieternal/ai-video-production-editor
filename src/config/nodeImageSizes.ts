/**
 * The picture size a Node page "Model" node can ask for (plan 54, APP-509).
 *
 * Before, the node sent a fixed 1K or 2K to every model. Only the models below take a size, each with its own default
 * (what the node sent before, so a saved graph makes the same pictures) and its own list. A size the model does not take
 * becomes the nearest one it does (ties go to the lower), like the video picker.
 */
export type NodeImageSize = '1K' | '2K' | '4K';

export const NODE_IMAGE_SIZES: readonly NodeImageSize[] = ['1K', '2K', '4K'];

type Spec = { options: readonly NodeImageSize[]; default: NodeImageSize };

const SIZED: Record<string, Spec> = {
  'Gemini 3 Pro': { options: ['1K', '2K', '4K'], default: '2K' },
  'Gemini 3 Pro (Replicate)': { options: ['1K', '2K', '4K'], default: '2K' },
  'Nano Banana 2 (fast)': { options: ['1K', '2K', '4K'], default: '1K' },
  'Nano Banana Pro': { options: ['1K', '2K', '4K'], default: '1K' },
  Seedream: { options: ['2K', '4K'], default: '2K' },
};

export const isNodeImageSize = (value: unknown): value is NodeImageSize => value === '1K' || value === '2K' || value === '4K';

/** null: the model has no size to choose (it is fixed, or the aspect ratio alone decides). */
export const nodeImageSizeSpec = (modelLabel: string): Spec | null => SIZED[modelLabel] || null;

/** The size to send: the wanted one when the model takes it, else the nearest; with no wish, the model's default. null when the model has no size. */
export const resolveNodeImageSize = (modelLabel: string, wanted?: unknown): NodeImageSize | null => {
  const spec = nodeImageSizeSpec(modelLabel);
  if (!spec) return null;
  if (!isNodeImageSize(wanted)) return spec.default;
  if (spec.options.includes(wanted)) return wanted;
  const rank = NODE_IMAGE_SIZES.indexOf(wanted);
  let best = spec.options[0];
  for (const option of spec.options) {
    const distance = Math.abs(NODE_IMAGE_SIZES.indexOf(option) - rank);
    const bestDistance = Math.abs(NODE_IMAGE_SIZES.indexOf(best) - rank);
    if (distance < bestDistance || (distance === bestDistance && NODE_IMAGE_SIZES.indexOf(option) < NODE_IMAGE_SIZES.indexOf(best))) best = option;
  }
  return best;
};
