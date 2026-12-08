// The ids the app accepts for the per-shot choices of slice 1 of plan 48 (APP-268). No imports from the checker, so the checker can use them.

import { FOCUS_OPTIONS, PACE_OPTIONS, STABILITY_OPTIONS } from '../data/cameraFeel.ts';
import { COMPOSITION_PRESETS } from '../data/compositionData.ts';
import { WEATHER_PRESETS } from '../data/weatherData.ts';
import { EYELINE_PRESETS, SCREEN_SIDE_PRESETS } from '../data/eyelineData.ts';
import { AUDIO_POLICIES } from '../services/audioPolicy.ts';
import { VIDEO_RESOLUTION_LADDER } from '../config/videoResolutionLadder.ts';

export { DIRECTOR_PERSONA_IDS } from '../data/directorPersonaIds.ts';

export const VOICE_SOURCES = ['auto', 'model', 'provider', 'none'] as const;

const idsOf = (options: Array<{ id: string }>): string[] => options.map((o) => o.id).filter((id) => id !== 'none');
export const FOCUS_IDS = idsOf(FOCUS_OPTIONS);
export const STABILITY_IDS = idsOf(STABILITY_OPTIONS);
export const PACE_IDS = idsOf(PACE_OPTIONS);

// Plan 48 slice 3 (APP-322): the frame, the weather, the eyeline, the screen side and the audio policy.
export const COMPOSITION_IDS = COMPOSITION_PRESETS.map((entry) => entry.id);
export const WEATHER_IDS = WEATHER_PRESETS.map((entry) => entry.id);
export const EYELINE_IDS = EYELINE_PRESETS.map((entry) => entry.id);
export const SCREEN_SIDE_IDS = SCREEN_SIDE_PRESETS.map((entry) => entry.id);
/** The sizes a shot or a project can ask for (the video resolution picker). */
export const VIDEO_RESOLUTION_IDS: string[] = [...VIDEO_RESOLUTION_LADDER];
export const AUDIO_POLICY_IDS = AUDIO_POLICIES.filter((entry) => entry.id !== 'auto').map((entry) => entry.id);
