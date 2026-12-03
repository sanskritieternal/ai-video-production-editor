// The ids the app accepts for the per-shot choices of slice 1 of plan 48 (APP-268). No imports from the checker, so the checker can use them.

import { FOCUS_OPTIONS, PACE_OPTIONS, STABILITY_OPTIONS } from '../data/cameraFeel.ts';

/** The ids of the director personas the editor ships (BASE_DIRECTOR_PERSONAS in ProjectHubWorkspace.tsx). `none` is "no persona"; a project's own personas have ids of their own and are not listed here. A test compares this list with the editor's. */
export const DIRECTOR_PERSONA_IDS = ['none', 'large-format-realist', 'kinetic-dialogue', 'symmetric-pastel', 'classic-suspense', 'warm-adventure', 'lucas', 'custom'];

export const VOICE_SOURCES = ['auto', 'model', 'provider', 'none'] as const;

const idsOf = (options: Array<{ id: string }>): string[] => options.map((o) => o.id).filter((id) => id !== 'none');
export const FOCUS_IDS = idsOf(FOCUS_OPTIONS);
export const STABILITY_IDS = idsOf(STABILITY_OPTIONS);
export const PACE_IDS = idsOf(PACE_OPTIONS);
