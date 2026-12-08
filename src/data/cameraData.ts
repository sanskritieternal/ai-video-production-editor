// The camera bodies and lenses, in one place (audit B-003). No picture is imported here, so tests, the agent
// tools and the package importer can read the lists in plain Node. The pictures are added in
// cameraPictures.ts (image generation picker) and project-hub/cameraPresets.ts (Project Hub chips); both
// build their lists from the specs below, so a new lens or camera is added once.
// The prompt words live in promptPhrases.ts and are only looked up here.

import { CAMERA_PROMPTS, LENS_PROMPTS } from './promptPhrases.ts';

export type SensorSpec = {
    /** Active picture area in millimetres (nominal; the maker's exact figure depends on the recording mode). */
    widthMm: number;
    heightMm: number;
    /** Plain-language format name. */
    format: string;
};

export type CameraSpec = {
    id: string;
    /** The name shown in the editor and accepted by agents and the package importer. */
    label: string;
    /** The name the image generation picker shows when it differs from `label`. */
    pickerLabel?: string;
    prompt: string;
    /** Absent for "auto": no body is named in the prompt. */
    sensor?: SensorSpec;
};

export type LensType = 'Spherical' | 'Anamorphic' | 'Specialty';

export type LensSpec = {
    id: string;
    label: string;
    pickerLabel?: string;
    prompt: string;
    /** Focal length in millimetres. Absent for "auto". */
    focalMm?: number;
    type: LensType;
    /** Horizontal squeeze factor: 1 for spherical lenses, 2 for the 2x anamorphic. */
    squeeze: number;
    /** A lens that forces a picture shape: the value each picker uses (they spell the ratio differently) and the words added to the prompt. */
    aspectOverride?: { imageGeneration: string; projectHub: string; hint: string };
};

const camera = (id: string, label: string, sensor?: SensorSpec, pickerLabel?: string): CameraSpec => ({ id, label, pickerLabel, prompt: CAMERA_PROMPTS[id], sensor });
const lens = (id: string, label: string, focalMm: number | undefined, type: LensType = 'Spherical', extra: Partial<LensSpec> = {}): LensSpec =>
    ({ id, label, prompt: LENS_PROMPTS[id], focalMm, type, squeeze: 1, ...extra });

export const CAMERA_BODIES: CameraSpec[] = [
    camera('auto', 'Auto (No Camera Hint)', undefined, 'Auto Camera'),
    camera('arri-alexa35', 'ARRI Alexa 35', { widthMm: 27.99, heightMm: 19.22, format: 'Super 35 (4:3 open gate)' }),
    camera('red-vraptor', 'RED V-Raptor 8K', { widthMm: 40.96, heightMm: 21.6, format: 'Vista Vision 8K' }),
    camera('sony-venice2', 'Sony Venice 2', { widthMm: 36.2, heightMm: 24.1, format: 'Full frame 8.6K' }),
    camera('blackmagic-6k', 'Blackmagic 6K', { widthMm: 23.1, heightMm: 12.99, format: 'Super 35' }),
    camera('film-35mm', '35mm Film', { widthMm: 24.89, heightMm: 18.66, format: '35mm full aperture' }),
    camera('film-16mm', '16mm Film', { widthMm: 10.26, heightMm: 7.49, format: '16mm' }),
    camera('imax-70mm', 'IMAX 70mm', { widthMm: 69.6, heightMm: 48.5, format: '70mm 15-perf' }),
    camera('iphone-15', 'iPhone 15 Pro', { widthMm: 9.8, heightMm: 7.3, format: 'Phone main sensor (1/1.28 inch)' }),
];

export const LENS_SPECS: LensSpec[] = [
    lens('auto', 'Auto (No Lens Hint)', undefined, 'Spherical', { pickerLabel: 'Auto Lens' }),
    lens('14mm', '14mm Ultra Wide', 14),
    lens('20mm', '20mm Wide', 20),
    lens('24mm', '24mm Wide', 24),
    lens('28mm', '28mm Wide', 28),
    lens('35mm', '35mm', 35),
    lens('40mm', '40mm', 40),
    lens('50mm', '50mm', 50),
    lens('65mm', '65mm', 65),
    lens('70mm', '70mm', 70),
    lens('85mm', '85mm Portrait', 85),
    lens('macro-100', '100mm Macro', 100, 'Specialty'),
    lens('135mm', '135mm Telephoto', 135),
    lens('200mm', '200mm Telephoto', 200),
    lens('anamorphic-40', '40mm Anamorphic 2x', 40, 'Anamorphic', {
        pickerLabel: '40mm Anamorphic',
        squeeze: 2,
        aspectOverride: { imageGeneration: '239:100', projectHub: '2.39:1', hint: 'cinemascope 2.39:1, anamorphic de-squeezed, widescreen framing' },
    }),
    lens('tilt-shift-45', '45mm Tilt-Shift', 45, 'Specialty'),
    lens('probe-24', '24mm Probe Macro', 24, 'Specialty'),
    lens('vintage-58', '58mm Vintage', 58, 'Specialty'),
    lens('fisheye-8', '8mm Fisheye', 8, 'Specialty'),
];

export const cameraSpecById = (id: string): CameraSpec | undefined => CAMERA_BODIES.find((spec) => spec.id === id);
export const lensSpecById = (id: string): LensSpec | undefined => LENS_SPECS.find((spec) => spec.id === id);

/** "40mm" for a lens with a focal length, "-" for auto (what the lens card shows). */
export const lensFocalLengthText = (spec: LensSpec): string => (spec.focalMm ? `${spec.focalMm}mm` : '-');
