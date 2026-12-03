// The ids the app accepts for the per-shot choices of slice 1 of plan 48 (APP-268). No imports from the checker, so the checker can use them.

import { FOCUS_OPTIONS, PACE_OPTIONS, STABILITY_OPTIONS } from '../data/cameraFeel.ts';

export { DIRECTOR_PERSONA_IDS } from '../data/directorPersonaIds.ts';

export const VOICE_SOURCES = ['auto', 'model', 'provider', 'none'] as const;

const idsOf = (options: Array<{ id: string }>): string[] => options.map((o) => o.id).filter((id) => id !== 'none');
export const FOCUS_IDS = idsOf(FOCUS_OPTIONS);
export const STABILITY_IDS = idsOf(STABILITY_OPTIONS);
export const PACE_IDS = idsOf(PACE_OPTIONS);
