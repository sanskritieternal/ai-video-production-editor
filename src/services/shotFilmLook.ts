// A shot can leave the project's film look or change its strength, with a short reason (APP-150, part 1).
// The project holds one film look (storyBible.filmLook). Until now every shot used it unchanged. This file turns the
// project look plus a shot's optional override into the look that shot uses. Pure functions; no storage, no editor.
import { buildFilmLookPrompt, filmLookBand, filmLookIntensity, isFilmLookEmpty, normalizeFilmLook, type FilmLookSettings } from './filmLook.ts';
import { adaptFilmLookToScene, type SceneSource } from './filmLookScene.ts';

export type FilmLookOverrideMode = 'off' | 'strength';

export type FilmLookOverride = {
  /** 'off': this shot has no film look. 'strength': this shot uses the project look at another strength. */
  mode: FilmLookOverrideMode;
  /** 1 to 100, only with mode 'strength'. */
  intensity?: number;
  /** Why the shot differs, for the person reading the shot list (for example "flashback: no look"). */
  reason?: string;
};

export const FILM_LOOK_OVERRIDE_REASON_MAX = 160;

/** A clean override from anything stored or typed; undefined when it holds nothing usable. */
export const normalizeFilmLookOverride = (value: unknown): FilmLookOverride | undefined => {
  if (!value || typeof value !== 'object') return undefined;
  const raw = value as Record<string, unknown>;
  const reason = typeof raw.reason === 'string' ? raw.reason.replace(/\s+/g, ' ').trim().slice(0, FILM_LOOK_OVERRIDE_REASON_MAX) : '';
  if (raw.mode === 'off') return reason ? { mode: 'off', reason } : { mode: 'off' };
  if (raw.mode === 'strength') {
    const number = typeof raw.intensity === 'number' && Number.isFinite(raw.intensity) ? raw.intensity : undefined;
    if (number === undefined) return undefined;
    const intensity = Math.max(1, Math.min(100, Math.round(number)));
    return reason ? { mode: 'strength', intensity, reason } : { mode: 'strength', intensity };
  }
  return undefined;
};

/** The look one shot uses: the project look, or none, or the project look at the shot's own strength. */
export const resolveShotFilmLook = (project: FilmLookSettings | null | undefined, override?: FilmLookOverride | null): FilmLookSettings => {
  const clean = normalizeFilmLook(project);
  const shot = normalizeFilmLookOverride(override);
  if (!shot) return clean;
  if (shot.mode === 'off') return { intensity: 0 };
  if (isFilmLookEmpty(clean)) return clean;
  // A locked look keeps its frozen text, which has the strength written into it, so a shot at another strength is built from the
  // library without the lock. The project's own look and lock are not changed.
  const { locked, lockedPrompt, ...open } = clean;
  return normalizeFilmLook({ ...open, intensity: shot.intensity });
};

/** The film look text for one shot; empty when the shot has none. With the project's scene switch on, one sentence for the shot's kind of scene is added. */
export const buildShotFilmLookPrompt = (project: FilmLookSettings | null | undefined, override?: FilmLookOverride | null, scene?: SceneSource | null): string => {
  const text = buildFilmLookPrompt(resolveShotFilmLook(project, override));
  return normalizeFilmLook(project).sceneAdapt ? adaptFilmLookToScene(text, scene) : text;
};

/** A short line for the shot card: what this shot does with the film look, or '' when it follows the project. */
export const describeFilmLookOverride = (override?: FilmLookOverride | null): string => {
  const shot = normalizeFilmLookOverride(override);
  if (!shot) return '';
  const what = shot.mode === 'off' ? 'Film look off for this shot' : `Film look ${filmLookBand(shot.intensity ?? 50).label.toLowerCase()} (${shot.intensity}) for this shot`;
  return shot.reason ? `${what}: ${shot.reason}` : what;
};

/** The strength the project look has, for the control's starting value. */
export const projectFilmLookStrength = (project: FilmLookSettings | null | undefined): number => filmLookIntensity(normalizeFilmLook(project));
