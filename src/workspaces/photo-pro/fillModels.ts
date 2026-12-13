/**
 * Generative fill models of the Photo page (pure data and plumbing, no network).
 *
 * `available` models are wired to a service call in PhotoWorkspace. `planned`
 * models (listed in future-improvements/90-upstream-photo-compare.md) have no
 * service call yet; they are here so the request check, the mask handling and
 * the tests exist before the call does. A planned model is never offered in a
 * menu or accepted by the MCP tools until its entry is switched to available.
 * Nothing in this file makes a paid call.
 */
import type { Alpha } from './selectionOps.ts';

export type FillModelStatus = 'available' | 'planned';
/** `native`: the model takes the mask itself. `composite`: the result is cut to the selection by the editor. */
export type FillMaskHandling = 'native' | 'composite';

export type FillModelInfo = {
  id: string;
  label: string;
  status: FillModelStatus;
  maskHandling: FillMaskHandling;
  /** Resolutions the model accepts; empty means the model picks its own size. */
  resolutions: readonly string[];
  /** How many reference pictures a fill may carry (0 = none). */
  maxReferences: number;
  /** Needs a key or a paid call to prove it works. */
  needsKey: boolean;
};

export const FILL_MODELS: readonly FillModelInfo[] = [
  { id: 'nano-banana-pro', label: 'Nano Banana Pro', status: 'available', maskHandling: 'composite', resolutions: ['1K', '2K', '4K'], maxReferences: 0, needsKey: true },
  { id: 'nano-banana-2-fal', label: 'Nano Banana 2 (FAL)', status: 'available', maskHandling: 'composite', resolutions: ['1K', '2K', '4K'], maxReferences: 0, needsKey: true },
  { id: 'flux-2-pro', label: 'FLUX 2 Pro', status: 'available', maskHandling: 'composite', resolutions: ['match_input_image', '0.5 MP', '1 MP', '2 MP', '4 MP'], maxReferences: 0, needsKey: true },
  { id: 'z-turbo-inpaint', label: 'Z-Image Turbo Inpaint', status: 'available', maskHandling: 'native', resolutions: [], maxReferences: 0, needsKey: true },
  { id: 'flux-pro-fill', label: 'FLUX Pro Fill', status: 'planned', maskHandling: 'native', resolutions: [], maxReferences: 0, needsKey: true },
  { id: 'flux-kontext-inpaint', label: 'FLUX Kontext inpaint', status: 'planned', maskHandling: 'native', resolutions: [], maxReferences: 1, needsKey: true },
  { id: 'qwen-inpaint', label: 'Qwen inpaint', status: 'planned', maskHandling: 'native', resolutions: [], maxReferences: 0, needsKey: true },
  { id: 'bria-eraser', label: 'Bria Eraser', status: 'planned', maskHandling: 'native', resolutions: [], maxReferences: 0, needsKey: true },
  { id: 'gpt-image-2.5', label: 'GPT Image 2.5', status: 'planned', maskHandling: 'composite', resolutions: ['1K', '2K'], maxReferences: 4, needsKey: true },
  { id: 'seedream-5.5', label: 'Seedream 5.5', status: 'planned', maskHandling: 'composite', resolutions: ['2K', '4K'], maxReferences: 4, needsKey: true },
];

export const availableFillModels = () => FILL_MODELS.filter((m) => m.status === 'available');
export const plannedFillModels = () => FILL_MODELS.filter((m) => m.status === 'planned');
export const fillModelById = (id: string | undefined | null) => FILL_MODELS.find((m) => m.id === id);

export type FillRequest = { model: string; prompt?: string; resolution?: string; references?: number };

/** Checks a fill request against the registry; returns the model or throws a message a person can read. */
export function checkFillRequest(request: FillRequest): FillModelInfo {
  const model = fillModelById(request.model);
  if (!model) throw new Error(`Unknown fill model "${request.model}".`);
  if (model.status !== 'available') throw new Error(`${model.label} is not connected yet.`);
  if (request.resolution && model.resolutions.length && !model.resolutions.includes(request.resolution)) {
    throw new Error(`${model.label} does not take resolution ${request.resolution} (use ${model.resolutions.join(', ')}).`);
  }
  if ((request.references ?? 0) > model.maxReferences) {
    throw new Error(model.maxReferences ? `${model.label} takes at most ${model.maxReferences} reference picture(s).` : `${model.label} does not take reference pictures.`);
  }
  return model;
}

/** One provider call: the whole picture with the hole marked, in; the whole filled picture, out. */
export type FillProvider = (input: { prompt: string; image: Uint8ClampedArray; mask: Alpha; width: number; height: number; references: number }) => Promise<Uint8ClampedArray>;

/**
 * Cuts a provider result to the selection: inside the mask the generated
 * pixels, outside the original ones, soft where the mask is soft. Used for
 * models that cannot take a mask themselves.
 */
export function compositeToSelection(original: ArrayLike<number>, generated: ArrayLike<number>, mask: Alpha): Uint8ClampedArray {
  if (original.length !== generated.length || original.length !== mask.length * 4) throw new Error('The picture, the result and the mask differ in size.');
  const out = new Uint8ClampedArray(original.length);
  for (let p = 0; p < mask.length; p += 1) {
    const m = mask[p] / 255;
    for (let c = 0; c < 4; c += 1) out[p * 4 + c] = Math.round(generated[p * 4 + c] * m + original[p * 4 + c] * (1 - m));
  }
  return out;
}

/**
 * Runs a fill through a provider, after checking the request, and returns the
 * pixels to keep. The provider is a parameter so tests can pass a stub.
 */
export async function runFill(request: FillRequest, image: Uint8ClampedArray, mask: Alpha, width: number, height: number, provider: FillProvider): Promise<Uint8ClampedArray> {
  const model = checkFillRequest(request);
  const generated = await provider({ prompt: request.prompt ?? '', image, mask, width, height, references: request.references ?? 0 });
  return model.maskHandling === 'composite' ? compositeToSelection(image, generated, mask) : generated;
}

/** A click for a promptable segmentation model (SAM 3): points in document px, positive or negative. */
export type SegmentClick = { x: number; y: number; positive: boolean };

/** Turns clicks into the 0..1 form such a service takes; drops clicks outside the picture. */
export function segmentPrompt(clicks: readonly SegmentClick[], width: number, height: number) {
  const inside = clicks.filter((c) => Number.isFinite(c.x) && Number.isFinite(c.y) && c.x >= 0 && c.y >= 0 && c.x < width && c.y < height);
  return { points: inside.map((c) => [c.x / width, c.y / height] as [number, number]), labels: inside.map((c) => (c.positive ? 1 : 0)) };
}

/**
 * Reads a segmentation answer (one byte per pixel at any size, 0 or 255 or
 * anything between) into a selection at document size, nearest neighbour.
 */
export function segmentMaskToSelection(answer: ArrayLike<number>, answerWidth: number, answerHeight: number, width: number, height: number): Alpha {
  if (answer.length !== answerWidth * answerHeight) throw new Error('The segmentation answer has the wrong size.');
  const out = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y += 1) {
    const sy = Math.min(answerHeight - 1, Math.floor((y / height) * answerHeight));
    for (let x = 0; x < width; x += 1) out[y * width + x] = answer[sy * answerWidth + Math.min(answerWidth - 1, Math.floor((x / width) * answerWidth))];
  }
  return out;
}
