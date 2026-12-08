// The pictures for the camera bodies and lenses in cameraData.ts, and the lists the image generation picker shows.
// Kept apart from cameraData.ts because it imports image files, which plain Node (tests, agent tools) cannot read.

import defaultCamera from '../assets/cameras/default-camera.png';
import arriAlexa35 from '../assets/cameras/arri-alexa35.png';
import redVraptor from '../assets/cameras/red-vraptor.png';
import sonyVenice2 from '../assets/cameras/sony-venice2.png';
import blackmagic6k from '../assets/cameras/blackmagic-6k.png';
import film35mm from '../assets/cameras/film-35mm.png';
import film16mm from '../assets/cameras/film-16mm.png';
import imax70mm from '../assets/cameras/imax-70mm.png';
import iphone15 from '../assets/cameras/iphone-15.png';

import defaultLens from '../assets/lenses/default-lens.png';
import lens14mm from '../assets/lenses/14mm.png';
import lens20mm from '../assets/lenses/20mm.jpg';
import lens28mm from '../assets/lenses/28mm.jpg';
import lens40mm from '../assets/lenses/40mm.jpg';
import lens65mm from '../assets/lenses/65mm.jpg';
import lens70mm from '../assets/lenses/70mm.jpg';
import lensMacro100 from '../assets/lenses/macro-100.jpg';
import lens200mm from '../assets/lenses/200mm.jpg';
import lensFisheye8 from '../assets/lenses/fisheye-8.jpg';
import lens24mm from '../assets/lenses/24mm.png';
import lens35mm from '../assets/lenses/35mm.png';
import lens50mm from '../assets/lenses/50mm.png';
import lens85mm from '../assets/lenses/85mm.png';
import lens135mm from '../assets/lenses/135mm.png';
import lensAnamorphic40 from '../assets/lenses/anamorphic-40.png';
import lensTiltShift45 from '../assets/lenses/tilt-shift-45.png';
import lensProbe24 from '../assets/lenses/probe-24.png';
import lensVintage58 from '../assets/lenses/vintage-58.png';

import type { AspectRatioOption } from '../workspaces/ImageGenerationWorkspace';
import { CAMERA_BODIES, LENS_SPECS, lensFocalLengthText, type LensType } from './cameraData';

export const CAMERA_PICTURES: Record<string, string> = {
    'auto': defaultCamera,
    'arri-alexa35': arriAlexa35,
    'red-vraptor': redVraptor,
    'sony-venice2': sonyVenice2,
    'blackmagic-6k': blackmagic6k,
    'film-35mm': film35mm,
    'film-16mm': film16mm,
    'imax-70mm': imax70mm,
    'iphone-15': iphone15,
};

export const LENS_PICTURES: Record<string, string> = {
    'auto': defaultLens,
    '14mm': lens14mm,
    // Lenses without a picture of their own would use the generic lens picture; every lens has its own now.
    '20mm': lens20mm,
    '24mm': lens24mm,
    '28mm': lens28mm,
    '35mm': lens35mm,
    '40mm': lens40mm,
    '50mm': lens50mm,
    '65mm': lens65mm,
    '70mm': lens70mm,
    '85mm': lens85mm,
    'macro-100': lensMacro100,
    '135mm': lens135mm,
    '200mm': lens200mm,
    'anamorphic-40': lensAnamorphic40,
    'tilt-shift-45': lensTiltShift45,
    'probe-24': lensProbe24,
    'vintage-58': lensVintage58,
    'fisheye-8': lensFisheye8,
};

export type CameraPreset = {
    id: string;
    label: string;
    prompt: string;
    image: string;
};

export type LensPreset = {
    id: string;
    label: string;
    prompt: string;
    image: string;
    focalLength: string;
    type: LensType;
    aspectRatioOverride?: AspectRatioOption;
    aspectRatioHint?: string;
};

export const CAMERA_PRESETS: CameraPreset[] = CAMERA_BODIES.map((spec) => ({
    id: spec.id,
    label: spec.pickerLabel ?? spec.label,
    prompt: spec.prompt,
    image: CAMERA_PICTURES[spec.id] ?? defaultCamera,
}));

export const LENS_PRESETS: LensPreset[] = LENS_SPECS.map((spec) => ({
    id: spec.id,
    label: spec.pickerLabel ?? spec.label,
    prompt: spec.prompt,
    image: LENS_PICTURES[spec.id] ?? defaultLens,
    focalLength: lensFocalLengthText(spec),
    type: spec.type,
    ...(spec.aspectOverride ? { aspectRatioOverride: spec.aspectOverride.imageGeneration as AspectRatioOption, aspectRatioHint: spec.aspectOverride.hint } : {}),
}));
