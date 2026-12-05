// Camera body and lens presets with their pictures.

import { CAMERA_PROMPTS, LENS_PROMPTS } from '../../data/promptPhrases';
import camArriAlexa35 from '../../assets/cameras/arri-alexa35.png';
import camRedVraptor from '../../assets/cameras/red-vraptor.png';
import camSonyVenice2 from '../../assets/cameras/sony-venice2.png';
import camBlackmagic6k from '../../assets/cameras/blackmagic-6k.png';
import camFilm35mm from '../../assets/cameras/film-35mm.png';
import camFilm16mm from '../../assets/cameras/film-16mm.png';
import camImax70mm from '../../assets/cameras/imax-70mm.png';
import camIphone15 from '../../assets/cameras/iphone-15.png';
import lens14mm from '../../assets/lenses/14mm.png';
import lens20mm from '../../assets/lenses/20mm.jpg';
import lens28mm from '../../assets/lenses/28mm.jpg';
import lens40mm from '../../assets/lenses/40mm.jpg';
import lens65mm from '../../assets/lenses/65mm.jpg';
import lens70mm from '../../assets/lenses/70mm.jpg';
import lensMacro100 from '../../assets/lenses/macro-100.jpg';
import lens200mm from '../../assets/lenses/200mm.jpg';
import lensFisheye8 from '../../assets/lenses/fisheye-8.jpg';
import lens24mm from '../../assets/lenses/24mm.png';
import lens35mm from '../../assets/lenses/35mm.png';
import lens50mm from '../../assets/lenses/50mm.png';
import lens85mm from '../../assets/lenses/85mm.png';
import lens135mm from '../../assets/lenses/135mm.png';
import lensAnamorphic40 from '../../assets/lenses/anamorphic-40.png';
import lensTiltShift45 from '../../assets/lenses/tilt-shift-45.png';
import lensProbe24 from '../../assets/lenses/probe-24.png';
import lensVintage58 from '../../assets/lenses/vintage-58.png';
import type { AspectRatioOption } from './aspectRatio';

export type CameraPreset = { id: string; label: string; prompt: string; image?: string };
export type LensPreset = { id: string; label: string; prompt: string; aspectRatioOverride?: AspectRatioOption; aspectRatioHint?: string; image?: string };

export const CAMERA_PRESETS: CameraPreset[] = [
    { id: 'auto', label: 'Auto (No Camera Hint)', prompt: '' },
    { id: 'arri-alexa35', label: 'ARRI Alexa 35', prompt: CAMERA_PROMPTS["arri-alexa35"], image: camArriAlexa35 },
    { id: 'red-vraptor', label: 'RED V-Raptor 8K', prompt: CAMERA_PROMPTS["red-vraptor"], image: camRedVraptor },
    { id: 'sony-venice2', label: 'Sony Venice 2', prompt: CAMERA_PROMPTS["sony-venice2"], image: camSonyVenice2 },
    { id: 'blackmagic-6k', label: 'Blackmagic 6K', prompt: CAMERA_PROMPTS["blackmagic-6k"], image: camBlackmagic6k },
    { id: 'film-35mm', label: '35mm Film', prompt: CAMERA_PROMPTS["film-35mm"], image: camFilm35mm },
    { id: 'film-16mm', label: '16mm Film', prompt: CAMERA_PROMPTS["film-16mm"], image: camFilm16mm },
    { id: 'imax-70mm', label: 'IMAX 70mm', prompt: CAMERA_PROMPTS["imax-70mm"], image: camImax70mm },
    { id: 'iphone-15', label: 'iPhone 15 Pro', prompt: CAMERA_PROMPTS["iphone-15"], image: camIphone15 },
];

export const LENS_PRESETS_BUILT_IN: LensPreset[] = [
    { id: 'auto', label: 'Auto (No Lens Hint)', prompt: '' },
    { id: '14mm', label: '14mm Ultra Wide', prompt: LENS_PROMPTS["14mm"], image: lens14mm },
    { id: '20mm', label: '20mm Wide', prompt: LENS_PROMPTS["20mm"], image: lens20mm },
    { id: '24mm', label: '24mm Wide', prompt: LENS_PROMPTS["24mm"], image: lens24mm },
    { id: '28mm', label: '28mm Wide', prompt: LENS_PROMPTS["28mm"], image: lens28mm },
    { id: '35mm', label: '35mm', prompt: LENS_PROMPTS["35mm"], image: lens35mm },
    { id: '40mm', label: '40mm', prompt: LENS_PROMPTS["40mm"], image: lens40mm },
    { id: '50mm', label: '50mm', prompt: LENS_PROMPTS["50mm"], image: lens50mm },
    { id: '65mm', label: '65mm', prompt: LENS_PROMPTS["65mm"], image: lens65mm },
    { id: '70mm', label: '70mm', prompt: LENS_PROMPTS["70mm"], image: lens70mm },
    { id: '85mm', label: '85mm Portrait', prompt: LENS_PROMPTS["85mm"], image: lens85mm },
    { id: 'macro-100', label: '100mm Macro', prompt: LENS_PROMPTS["macro-100"], image: lensMacro100 },
    { id: '135mm', label: '135mm Telephoto', prompt: LENS_PROMPTS["135mm"], image: lens135mm },
    { id: '200mm', label: '200mm Telephoto', prompt: LENS_PROMPTS["200mm"], image: lens200mm },
    {
        id: 'anamorphic-40',
        label: '40mm Anamorphic 2x',
        prompt: LENS_PROMPTS["anamorphic-40"],
        aspectRatioOverride: '2.39:1',
        aspectRatioHint: 'cinemascope 2.39:1, anamorphic de-squeezed, widescreen framing',
        image: lensAnamorphic40
    },
    { id: 'tilt-shift-45', label: '45mm Tilt-Shift', prompt: LENS_PROMPTS["tilt-shift-45"], image: lensTiltShift45 },
    { id: 'probe-24', label: '24mm Probe Macro', prompt: LENS_PROMPTS["probe-24"], image: lensProbe24 },
    { id: 'vintage-58', label: '58mm Vintage', prompt: LENS_PROMPTS["vintage-58"], image: lensVintage58 },
    { id: 'fisheye-8', label: '8mm Fisheye', prompt: LENS_PROMPTS["fisheye-8"], image: lensFisheye8 },
];
