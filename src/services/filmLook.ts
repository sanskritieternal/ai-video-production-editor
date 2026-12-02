/**
 * The film look of a project (APP-121, plan 32): an optional layer next to the art style.
 * The art style says what medium the picture is (anime, oil paint, photograph); the film look says how it is
 * rendered (colour, tone, texture, atmosphere, optics). It is stored in the project (`storyBible.filmLook`) and
 * added to every picture and video prompt; a locked film look cannot be changed until it is unlocked.
 */
import { FILM_LOOK_BY_ID, FILM_LOOK_CLASHES, FILM_LOOK_TYPES, FILM_LOOKS, type FilmLookEntry, type FilmLookType } from '../data/filmLookData.ts';

export type FilmLookSettings = {
  /** The complete look that sets the identity. */
  primaryId?: string;
  /** An optional second complete look, blended in lightly. */
  secondaryId?: string;
  /** How much of the blend the secondary look takes, 10 to 50 percent (APP-150). Not set: a lighter touch, as before. Needs a secondary. */
  secondaryShare?: number;
  /** Layers of the other types: one per type, except optical effects (up to three, APP-206). */
  layerIds?: string[];
  /** 0 (off) to 100. Defaults to 50 (balanced). */
  intensity?: number;
  /** When on, the film look cannot be edited until it is unlocked. Applies to the film look only, not the art style. */
  locked?: boolean;
  /** The finished film look text, stored when the look is locked so that a later change of the library cannot alter a locked project (APP-206). */
  lockedPrompt?: string;
  /** Each shot's film look text gets one extra sentence for its kind of scene (night, day, inside, outside). Off unless switched on (APP-150). Not frozen by the lock. */
  sceneAdapt?: boolean;
};

export const DEFAULT_FILM_LOOK_INTENSITY = 50;
export const MIN_SECONDARY_SHARE = 10;
export const MAX_SECONDARY_SHARE = 50;
export const MAX_FILM_LOOK_LAYERS = 5;
/** How many layers of one type may be active at once. Optical effects stack (halation with light leak and vignette); the other types keep one. */
export const MAX_LAYERS_PER_TYPE: Partial<Record<FilmLookType, number>> = { optical: 3 };
const capOfType = (type: FilmLookType): number => MAX_LAYERS_PER_TYPE[type] ?? 1;
const MAX_LOCKED_PROMPT_LENGTH = 4000;

export const FILM_LOOK_BANDS: ReadonlyArray<{ max: number; label: string; phrase: string }> = [
  { max: 0, label: 'Off', phrase: '' },
  { max: 20, label: 'Subtle', phrase: 'a subtle hint of' },
  { max: 40, label: 'Light', phrase: 'a light, restrained' },
  { max: 60, label: 'Balanced', phrase: 'a clearly visible' },
  { max: 80, label: 'Strong', phrase: 'a strong, dominant' },
  { max: 100, label: 'Extreme', phrase: 'a highly stylised, extreme' },
];

const clampIntensity = (value: unknown): number => {
  const number = Number(value);
  if (!Number.isFinite(number)) return DEFAULT_FILM_LOOK_INTENSITY;
  return Math.min(100, Math.max(0, Math.round(number)));
};

export const filmLookIntensity = (settings: FilmLookSettings | null | undefined): number =>
  settings && settings.intensity !== undefined ? clampIntensity(settings.intensity) : DEFAULT_FILM_LOOK_INTENSITY;

export const filmLookBand = (intensity: number) => FILM_LOOK_BANDS.find((band) => intensity <= band.max) || FILM_LOOK_BANDS[FILM_LOOK_BANDS.length - 1];

const entryOf = (id: string | undefined, type?: FilmLookType): FilmLookEntry | undefined => {
  const found = id ? FILM_LOOK_BY_ID.get(id) : undefined;
  return found && (!type || found.type === type) ? found : undefined;
};

/** What the settings really hold: unknown ids dropped, layers capped per type, a secondary that is not the primary. A locked look also holds its frozen text. */
export const normalizeFilmLook = (settings: FilmLookSettings | null | undefined): FilmLookSettings => {
  const primary = entryOf(settings?.primaryId, 'complete');
  const secondary = entryOf(settings?.secondaryId, 'complete');
  const countByType = new Map<FilmLookType, number>();
  const layers: string[] = [];
  for (const id of settings?.layerIds || []) {
    const layer = entryOf(id);
    if (!layer || layer.type === 'complete' || layers.includes(layer.id)) continue;
    const used = countByType.get(layer.type) || 0;
    if (used >= capOfType(layer.type)) continue;
    countByType.set(layer.type, used + 1);
    layers.push(layer.id);
  }
  const base: FilmLookSettings = {
    ...(primary ? { primaryId: primary.id } : {}),
    ...(secondary && secondary.id !== primary?.id && primary ? { secondaryId: secondary.id } : {}),
    ...(secondary && secondary.id !== primary?.id && primary && typeof settings?.secondaryShare === 'number' && Number.isFinite(settings.secondaryShare)
      ? { secondaryShare: Math.max(MIN_SECONDARY_SHARE, Math.min(MAX_SECONDARY_SHARE, Math.round(settings.secondaryShare))) } : {}),
    ...(layers.length ? { layerIds: layers.slice(0, MAX_FILM_LOOK_LAYERS) } : {}),
    intensity: filmLookIntensity(settings),
    ...(settings?.sceneAdapt === true ? { sceneAdapt: true } : {}),
  };
  if (!settings?.locked) return base;
  // A look locked before the text was stored gets it now, from the library as it is at this moment.
  const stored = typeof settings.lockedPrompt === 'string' ? settings.lockedPrompt.trim().slice(0, MAX_LOCKED_PROMPT_LENGTH) : '';
  const frozen = stored || liveFilmLookPrompt(base);
  return { ...base, locked: true, ...(frozen ? { lockedPrompt: frozen } : {}) };
};

/** True when there is nothing to add to a prompt. */
export const isFilmLookEmpty = (settings: FilmLookSettings | null | undefined): boolean => {
  const clean = normalizeFilmLook(settings);
  return filmLookIntensity(clean) === 0 || (!clean.primaryId && !(clean.layerIds && clean.layerIds.length));
};

/** The film look text built from the library as it is now (never the frozen text of a lock). Takes settings that are already normalised. */
const liveFilmLookPrompt = (clean: FilmLookSettings): string => {
  if (filmLookIntensity(clean) === 0 || (!clean.primaryId && !(clean.layerIds && clean.layerIds.length))) return '';
  const band = filmLookBand(filmLookIntensity(clean));
  const primary = entryOf(clean.primaryId);
  const secondary = entryOf(clean.secondaryId);
  const layers = (clean.layerIds || []).map((id) => entryOf(id)).filter((entry): entry is FilmLookEntry => Boolean(entry));
  const parts: string[] = [];
  const share = secondary && primary && clean.secondaryShare ? clean.secondaryShare : undefined;
  if (primary && secondary && share) parts.push(`film look, ${band.phrase} blend of ${100 - share} percent ${primary.prompt} with ${share} percent ${secondary.prompt}`);
  else if (primary) parts.push(`film look, ${band.phrase} ${primary.prompt}`);
  else parts.push(`film look layers at ${band.label.toLowerCase()} strength`);
  if (secondary && !share) parts.push(`with a lighter secondary touch of ${secondary.prompt}`);
  for (const layer of layers) parts.push(layer.prompt);
  parts.push('the same palette, tonal response, texture and grain across every shot, stable and without flicker, scene facts, subjects, period and action unchanged');
  const avoid = Array.from(new Set([primary, secondary, ...layers].flatMap((entry) => (entry ? entry.avoid.split(',').map((item) => item.trim()).filter(Boolean) : []))));
  if (avoid.length) parts.push(`avoid ${avoid.join(', ')}`);
  return parts.join(', ');
};

/**
 * The film look as one block of prompt text: the primary look at the chosen strength, a lighter secondary, the
 * layers, the rule that scene facts win, and what to avoid. An empty string when there is no film look or it is off.
 * A locked look uses the text stored when it was locked, so a later change of the library does not alter it.
 */
export const buildFilmLookPrompt = (settings: FilmLookSettings | null | undefined): string => {
  const clean = normalizeFilmLook(settings);
  if (isFilmLookEmpty(clean)) return '';
  if (clean.locked && clean.lockedPrompt) return clean.lockedPrompt;
  return liveFilmLookPrompt(clean);
};

/** Whether a locked look still matches the library: 'current', 'changed' (the library text differs from the frozen text), or 'none' (not locked). */
export const filmLookLockStatus = (settings: FilmLookSettings | null | undefined): 'none' | 'current' | 'changed' => {
  const clean = normalizeFilmLook(settings);
  if (!clean.locked || !clean.lockedPrompt) return 'none';
  const { locked, lockedPrompt, ...open } = clean;
  return liveFilmLookPrompt(open) === lockedPrompt ? 'current' : 'changed';
};

/** Re-freezes a locked look from the library as it is now (the Refresh from library button). */
export const refreshLockedFilmLook = (settings: FilmLookSettings | null | undefined): FilmLookSettings => {
  const clean = normalizeFilmLook(settings);
  if (!clean.locked) return clean;
  const { lockedPrompt, ...rest } = clean;
  return normalizeFilmLook(rest);
};

export type FilmLookChoice = { settings: FilmLookSettings; changed: boolean };

/** Click on a tile: a complete look becomes the primary, any other type becomes (or leaves) its layer. */
export const chooseFilmLook = (settings: FilmLookSettings | null | undefined, id: string): FilmLookChoice => {
  const current = normalizeFilmLook(settings);
  if (current.locked) return { settings: current, changed: false };
  const picked = entryOf(id);
  if (!picked) return { settings: current, changed: false };
  if (picked.type === 'complete') {
    if (current.primaryId === picked.id) return { settings: normalizeFilmLook({ ...current, primaryId: undefined, secondaryId: undefined }), changed: true };
    const secondaryId = current.secondaryId === picked.id ? undefined : current.secondaryId;
    return { settings: normalizeFilmLook({ ...current, primaryId: picked.id, secondaryId }), changed: true };
  }
  const all = current.layerIds || [];
  // A second click on a chosen tile removes it.
  if (all.includes(picked.id)) return { settings: normalizeFilmLook({ ...current, layerIds: all.filter((layerId) => layerId !== picked.id) }), changed: true };
  // When the type is full, the oldest layer of that type makes room for the new one.
  const sameType = all.filter((layerId) => entryOf(layerId)?.type === picked.type);
  const dropped = sameType.length >= capOfType(picked.type) ? sameType.slice(0, sameType.length - capOfType(picked.type) + 1) : [];
  const kept = all.filter((layerId) => !dropped.includes(layerId));
  return { settings: normalizeFilmLook({ ...current, layerIds: [...kept, picked.id] }), changed: true };
};

/** Make a complete look the lighter secondary (or clear it). A primary is needed first. */
export const chooseSecondaryFilmLook = (settings: FilmLookSettings | null | undefined, id: string | null): FilmLookChoice => {
  const current = normalizeFilmLook(settings);
  if (current.locked) return { settings: current, changed: false };
  if (id === null || current.secondaryId === id) return { settings: normalizeFilmLook({ ...current, secondaryId: undefined }), changed: Boolean(current.secondaryId) };
  const picked = entryOf(id, 'complete');
  if (!picked || !current.primaryId || picked.id === current.primaryId) return { settings: current, changed: false };
  return { settings: normalizeFilmLook({ ...current, secondaryId: picked.id }), changed: true };
};

export const setFilmLookIntensity = (settings: FilmLookSettings | null | undefined, intensity: number): FilmLookSettings => {
  const current = normalizeFilmLook(settings);
  return current.locked ? current : normalizeFilmLook({ ...current, intensity: clampIntensity(intensity) });
};

/** The secondary look's share of the blend, 10 to 50 percent; null goes back to a lighter touch. A locked look is not changed. */
export const setFilmLookSecondaryShare = (settings: FilmLookSettings | null | undefined, share: number | null): FilmLookSettings => {
  const current = normalizeFilmLook(settings);
  if (current.locked || !current.secondaryId) return current;
  const { secondaryShare, ...rest } = current;
  return share === null || !Number.isFinite(share) ? normalizeFilmLook(rest) : normalizeFilmLook({ ...rest, secondaryShare: share });
};

export const setFilmLookLocked = (settings: FilmLookSettings | null | undefined, locked: boolean): FilmLookSettings => {
  const { lockedPrompt, ...rest } = normalizeFilmLook(settings);
  // Locking stores the text as the library has it now; unlocking drops the stored text.
  return normalizeFilmLook({ ...rest, locked });
};

export const clearFilmLook = (settings: FilmLookSettings | null | undefined): FilmLookSettings => {
  const current = normalizeFilmLook(settings);
  return current.locked ? current : { intensity: DEFAULT_FILM_LOOK_INTENSITY };
};

/** Advisory warnings for the combination (never a block): known clashes and a look picked twice. */
export const filmLookWarnings = (settings: FilmLookSettings | null | undefined, options: { artStyleIsNotPhotographic?: boolean } = {}): string[] => {
  const clean = normalizeFilmLook(settings);
  const ids = new Set([clean.primaryId, clean.secondaryId, ...(clean.layerIds || [])].filter((id): id is string => Boolean(id)));
  const warnings: string[] = [];
  for (const clash of FILM_LOOK_CLASHES) {
    if (ids.has(clash.a) && ids.has(clash.b)) {
      warnings.push(`${FILM_LOOK_BY_ID.get(clash.a)?.label} with ${FILM_LOOK_BY_ID.get(clash.b)?.label}: ${clash.why}`);
    }
  }
  if (filmLookIntensity(clean) >= 81 && !isFilmLookEmpty(clean)) warnings.push('Extreme strength can distort the scene or add artefacts. Strong or lower keeps the scene readable.');
  if (options.artStyleIsNotPhotographic && (clean.layerIds || []).some((id) => ['film', 'optical'].includes(FILM_LOOK_BY_ID.get(id)?.type || ''))) {
    warnings.push('Film stock and lens effects are photographic. With a painted, drawn or animated art style they may look odd or be ignored.');
  }
  return warnings;
};

/** A short line for a summary: "Amber (Balanced) + Mist, Fine Grain Cinema". */
export const describeFilmLook = (settings: FilmLookSettings | null | undefined): string => {
  const clean = normalizeFilmLook(settings);
  if (isFilmLookEmpty(clean)) return clean.intensity === 0 && (clean.primaryId || clean.layerIds?.length) ? 'Film look off' : 'No film look';
  const labels = [clean.primaryId, clean.secondaryId, ...(clean.layerIds || [])].map((id) => entryOf(id)?.label).filter(Boolean) as string[];
  return `${labels.join(' + ')} (${filmLookBand(filmLookIntensity(clean)).label}${clean.locked ? ', locked' : ''})`;
};

const foldName = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '');

/** A film look id from what someone wrote: the id, or the name shown in the editor, with any case, spacing or punctuation. */
export const resolveFilmLookId = (value: unknown, type?: FilmLookType | 'layer'): string | undefined => {
  const written = typeof value === 'string' ? value.trim() : '';
  const folded = foldName(written);
  if (!folded) return undefined;
  const found = FILM_LOOKS.find((look) => look.id === written || foldName(look.id) === folded || foldName(look.label) === folded);
  if (!found) return undefined;
  if (type === 'layer') return found.type === 'complete' ? undefined : found.id;
  return !type || found.type === type ? found.id : undefined;
};

/** The library as id and name lists per type, for a tool or a prompt. */
export const filmLookLibrary = (): Record<string, Array<{ id: string; label: string }>> =>
  Object.fromEntries(FILM_LOOK_TYPES.map((type) => [type.id, FILM_LOOKS.filter((look) => look.type === type.id).map(({ id, label }) => ({ id, label }))]));
