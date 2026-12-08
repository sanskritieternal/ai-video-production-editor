// Camera body and lens presets for the Project Hub chips. The lists come from src/data/cameraData.ts (one source for
// the whole editor); this file only adds the pictures and the shape the Hub reads.

import { CAMERA_BODIES, LENS_SPECS } from '../../data/cameraData';
import { CAMERA_PICTURES, LENS_PICTURES } from '../../data/cameraPictures';
import type { AspectRatioOption } from './aspectRatio';

export type CameraPreset = { id: string; label: string; prompt: string; image?: string };
export type LensPreset = { id: string; label: string; prompt: string; aspectRatioOverride?: AspectRatioOption; aspectRatioHint?: string; image?: string };

// "Auto" has no words to send, so its chip carries no picture.
export const CAMERA_PRESETS: CameraPreset[] = CAMERA_BODIES.map((spec) => ({
    id: spec.id,
    label: spec.label,
    prompt: spec.prompt,
    ...(spec.prompt ? { image: CAMERA_PICTURES[spec.id] } : {}),
}));

export const LENS_PRESETS_BUILT_IN: LensPreset[] = LENS_SPECS.map((spec) => ({
    id: spec.id,
    label: spec.label,
    prompt: spec.prompt,
    ...(spec.aspectOverride ? { aspectRatioOverride: spec.aspectOverride.projectHub as AspectRatioOption, aspectRatioHint: spec.aspectOverride.hint } : {}),
    ...(spec.prompt ? { image: LENS_PICTURES[spec.id] } : {}),
}));
