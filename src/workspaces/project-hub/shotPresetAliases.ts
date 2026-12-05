// Loose shot-type and lighting names mapped to preset ids.

import { SHOT_TYPE_PRESETS } from '../../data/shotTypeData';
import { LIGHTING_PRESETS } from '../../data/lightingData';

import { LIGHTING_ALIASES, SHOT_TYPE_ALIASES, normalizePresetId } from '../../data/shotPresetNames';

export { LIGHTING_ALIASES, SHOT_TYPE_ALIASES, normalizePresetId };

export const resolveShotTypePresetId = (value?: string) => {
    const normalized = normalizePresetId(value);
    if (!normalized) return undefined;
    const aliased = SHOT_TYPE_ALIASES[normalized] || normalized;
    return SHOT_TYPE_PRESETS.some((preset) => preset.id === aliased) ? aliased : undefined;
};

export const resolveLightingPresetId = (value?: string) => {
    const normalized = normalizePresetId(value);
    if (!normalized) return undefined;
    const aliased = LIGHTING_ALIASES[normalized] || normalized;
    return LIGHTING_PRESETS.some((preset) => preset.id === aliased) ? aliased : undefined;
};
