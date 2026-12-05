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

import { AspectRatioOption } from '../workspaces/ImageGenerationWorkspace';
import { CAMERA_PROMPTS, LENS_PROMPTS } from './promptPhrases';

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
    type: 'Spherical' | 'Anamorphic' | 'Specialty';
    aspectRatioOverride?: AspectRatioOption;
    aspectRatioHint?: string;
};

export const CAMERA_PRESETS: CameraPreset[] = [
    { id: 'auto', label: 'Auto Camera', prompt: CAMERA_PROMPTS["auto"], image: defaultCamera },
    { id: 'arri-alexa35', label: 'ARRI Alexa 35', prompt: CAMERA_PROMPTS["arri-alexa35"], image: arriAlexa35 },
    { id: 'red-vraptor', label: 'RED V-Raptor 8K', prompt: CAMERA_PROMPTS["red-vraptor"], image: redVraptor },
    { id: 'sony-venice2', label: 'Sony Venice 2', prompt: CAMERA_PROMPTS["sony-venice2"], image: sonyVenice2 },
    { id: 'blackmagic-6k', label: 'Blackmagic 6K', prompt: CAMERA_PROMPTS["blackmagic-6k"], image: blackmagic6k },
    { id: 'film-35mm', label: '35mm Film', prompt: CAMERA_PROMPTS["film-35mm"], image: film35mm },
    { id: 'film-16mm', label: '16mm Film', prompt: CAMERA_PROMPTS["film-16mm"], image: film16mm },
    { id: 'imax-70mm', label: 'IMAX 70mm', prompt: CAMERA_PROMPTS["imax-70mm"], image: imax70mm },
    { id: 'iphone-15', label: 'iPhone 15 Pro', prompt: CAMERA_PROMPTS["iphone-15"], image: iphone15 },
];

export const LENS_PRESETS: LensPreset[] = [
    { id: 'auto', label: 'Auto Lens', prompt: LENS_PROMPTS["auto"], image: defaultLens, focalLength: '-', type: 'Spherical' },
    { id: '14mm', label: '14mm Ultra Wide', prompt: LENS_PROMPTS["14mm"], image: lens14mm, focalLength: '14mm', type: 'Spherical' },
    // Lenses without a picture of their own use the generic lens picture.
    { id: '20mm', label: '20mm Wide', prompt: LENS_PROMPTS["20mm"], image: lens20mm, focalLength: '20mm', type: 'Spherical' },
    { id: '24mm', label: '24mm Wide', prompt: LENS_PROMPTS["24mm"], image: lens24mm, focalLength: '24mm', type: 'Spherical' },
    { id: '28mm', label: '28mm Wide', prompt: LENS_PROMPTS["28mm"], image: lens28mm, focalLength: '28mm', type: 'Spherical' },
    { id: '35mm', label: '35mm', prompt: LENS_PROMPTS["35mm"], image: lens35mm, focalLength: '35mm', type: 'Spherical' },
    { id: '40mm', label: '40mm', prompt: LENS_PROMPTS["40mm"], image: lens40mm, focalLength: '40mm', type: 'Spherical' },
    { id: '50mm', label: '50mm', prompt: LENS_PROMPTS["50mm"], image: lens50mm, focalLength: '50mm', type: 'Spherical' },
    { id: '65mm', label: '65mm', prompt: LENS_PROMPTS["65mm"], image: lens65mm, focalLength: '65mm', type: 'Spherical' },
    { id: '70mm', label: '70mm', prompt: LENS_PROMPTS["70mm"], image: lens70mm, focalLength: '70mm', type: 'Spherical' },
    { id: '85mm', label: '85mm Portrait', prompt: LENS_PROMPTS["85mm"], image: lens85mm, focalLength: '85mm', type: 'Spherical' },
    { id: 'macro-100', label: '100mm Macro', prompt: LENS_PROMPTS["macro-100"], image: lensMacro100, focalLength: '100mm', type: 'Specialty' },
    { id: '135mm', label: '135mm Telephoto', prompt: LENS_PROMPTS["135mm"], image: lens135mm, focalLength: '135mm', type: 'Spherical' },
    { id: '200mm', label: '200mm Telephoto', prompt: LENS_PROMPTS["200mm"], image: lens200mm, focalLength: '200mm', type: 'Spherical' },
    {
        id: 'anamorphic-40',
        label: '40mm Anamorphic',
        prompt: LENS_PROMPTS["anamorphic-40"],
        image: lensAnamorphic40,
        focalLength: '40mm',
        type: 'Anamorphic',
        aspectRatioOverride: '239:100',
        aspectRatioHint: 'cinemascope 2.39:1, anamorphic de-squeezed, widescreen framing',
    },
    { id: 'tilt-shift-45', label: '45mm Tilt-Shift', prompt: LENS_PROMPTS["tilt-shift-45"], image: lensTiltShift45, focalLength: '45mm', type: 'Specialty' },
    { id: 'probe-24', label: '24mm Probe Macro', prompt: LENS_PROMPTS["probe-24"], image: lensProbe24, focalLength: '24mm', type: 'Specialty' },
    { id: 'vintage-58', label: '58mm Vintage', prompt: LENS_PROMPTS["vintage-58"], image: lensVintage58, focalLength: '58mm', type: 'Specialty' },
    { id: 'fisheye-8', label: '8mm Fisheye', prompt: LENS_PROMPTS["fisheye-8"], image: lensFisheye8, focalLength: '8mm', type: 'Specialty' },
];
