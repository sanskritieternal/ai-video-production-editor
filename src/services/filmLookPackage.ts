// The film look in a project package (APP-150, part 6). The package files are the generator's, with its numbered sections, and a new
// numbered section would need a change in the generator, so the app reads the film look from keys in the project-wide look block
// (section 9, next to styleWeight and midjourneyParams) and the per-shot override from a key of the shot. Pure functions.
import { normalizeFilmLook, resolveFilmLookId, type FilmLookSettings } from './filmLook.ts';
import { normalizeFilmLookOverride, type FilmLookOverride } from './shotFilmLook.ts';

export const FILM_LOOK_PACKAGE_KEYS = ['filmLook', 'filmLookSecondary', 'filmLookSecondaryShare', 'filmLookLayers', 'filmLookIntensity', 'filmLookLocked', 'filmLookSceneAdapt'] as const;

const EMPTY = /^(none|n\/a|null|nil|-|—|–)?$/i;
const clean = (value: string | undefined): string | undefined => {
  const trimmed = (value || '').trim();
  return EMPTY.test(trimmed) ? undefined : trimmed;
};
const yes = (value: string | undefined): boolean | undefined => {
  const t = clean(value)?.toLowerCase();
  if (!t) return undefined;
  if (/^(yes|true|on|1)$/.test(t)) return true;
  if (/^(no|false|off|0)$/.test(t)) return false;
  return undefined;
};

/**
 * The project film look from the keys of the project-wide look block. No settings when the block names no film look. Names may be
 * ids or the names shown in the editor; a name that is not a look is reported and left out, never guessed.
 */
export const parseFilmLookFields = (fields: Record<string, string | undefined>): { settings?: FilmLookSettings; warnings: string[] } => {
  const warnings: string[] = [];
  const primaryText = clean(fields.filmLook);
  const secondaryText = clean(fields.filmLookSecondary);
  const layersText = clean(fields.filmLookLayers);
  const intensityText = clean(fields.filmLookIntensity);
  const shareText = clean(fields.filmLookSecondaryShare);
  const lockedText = clean(fields.filmLookLocked);
  const sceneText = clean(fields.filmLookSceneAdapt);
  if (!primaryText && !secondaryText && !layersText && !intensityText && !shareText && !lockedText && !sceneText) return { warnings };
  const draft: FilmLookSettings = {};
  if (primaryText) {
    const id = resolveFilmLookId(primaryText, 'complete');
    if (id) draft.primaryId = id;
    else warnings.push(`Project look: filmLook "${primaryText}" is not a complete film look, so it was left out.`);
  }
  if (secondaryText) {
    const id = resolveFilmLookId(secondaryText, 'complete');
    if (!id) warnings.push(`Project look: filmLookSecondary "${secondaryText}" is not a complete film look, so it was left out.`);
    else if (!draft.primaryId) warnings.push('Project look: filmLookSecondary needs a filmLook (the primary), so it was left out.');
    else draft.secondaryId = id;
  }
  if (layersText) {
    const ids: string[] = [];
    for (const name of layersText.split(/[;,]/).map((item) => item.trim()).filter((item) => !EMPTY.test(item))) {
      const id = resolveFilmLookId(name, 'layer');
      if (id) ids.push(id);
      else warnings.push(`Project look: filmLookLayers "${name}" is not a film look layer (palette, atmosphere, film, tonal or optical), so it was left out.`);
    }
    if (ids.length) draft.layerIds = ids;
  }
  if (intensityText) {
    const value = Number(intensityText);
    if (Number.isFinite(value) && value >= 0 && value <= 100) draft.intensity = value;
    else warnings.push(`Project look: filmLookIntensity "${intensityText}" must be a number from 0 to 100, so the default was kept.`);
  }
  if (shareText) {
    const value = Number(shareText);
    if (Number.isFinite(value) && value >= 10 && value <= 50 && draft.secondaryId) draft.secondaryShare = value;
    else warnings.push(`Project look: filmLookSecondaryShare "${shareText}" must be 10 to 50 and needs a secondary look, so it was left out.`);
  }
  if (lockedText) {
    const value = yes(lockedText);
    if (value === undefined) warnings.push(`Project look: filmLookLocked "${lockedText}" must be yes or no, so it was left out.`);
    else if (value) draft.locked = true;
  }
  if (sceneText) {
    const value = yes(sceneText);
    if (value === undefined) warnings.push(`Project look: filmLookSceneAdapt "${sceneText}" must be yes or no, so it was left out.`);
    else if (value) draft.sceneAdapt = true;
  }
  const settings = normalizeFilmLook(draft);
  // Nothing usable left (every name was wrong): no film look to set.
  if (!settings.primaryId && !settings.layerIds?.length) return { warnings };
  return { settings, warnings };
};

/**
 * One shot's film look override from its file line: "off", or "strength 90", each with an optional reason after a bar
 * ("off | flashback"). null means the shot follows the project look ("project"); undefined means the text was not understood.
 */
export const parseFilmLookOverrideText = (value: string): FilmLookOverride | null | undefined => {
  const [head, ...rest] = value.split('|');
  const reason = rest.join('|').trim();
  const mode = head.trim().toLowerCase().replace(/\s+/g, ' ');
  if (mode === 'project' || mode === 'follow project') return null;
  if (mode === 'off') return normalizeFilmLookOverride({ mode: 'off', reason });
  const strength = /^strength:?\s*(\d{1,3})$/.exec(mode);
  if (strength) return normalizeFilmLookOverride({ mode: 'strength', intensity: Number(strength[1]), reason });
  return undefined;
};
