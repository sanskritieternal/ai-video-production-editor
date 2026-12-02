// Promo templates (APP-156, slice B4): what the gallery shows and remembers. Plain functions, so they are tested without a page.
import type { PromoCategory, PromoTemplate } from './promoTypes.ts';

/** Our own wording for the categories. */
export const PROMO_CATEGORY_LABELS: Record<PromoCategory, string> = {
  agency: 'Agencies and portfolios',
  business: 'Local business and services',
  ecommerce: 'Online shops',
  apps: 'Mobile apps',
  personal: 'Creators and personal brands',
  saas: 'Software and SaaS',
};

/** What the chips filter by: everything, the user's favourites, the ones used lately, or one category. */
export type PromoFilter = 'all' | 'favourites' | 'recent' | PromoCategory;

export type PromoPrefs = { favourites: string[]; recent: string[] };

export const EMPTY_PREFS: PromoPrefs = { favourites: [], recent: [] };

/** How many recently used templates are kept. */
export const MAX_RECENT = 8;

const cleanList = (value: unknown, max: number): string[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const entry of value) if (typeof entry === 'string' && entry && !seen.has(entry)) seen.add(entry);
  return Array.from(seen).slice(0, max);
};

/** Reads what was saved. Anything that is not the expected shape (a hand-edited or an old file) gives an empty list, never an error. */
export const parsePrefs = (raw: string | null | undefined): PromoPrefs => {
  if (!raw) return { favourites: [], recent: [] };
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    return { favourites: cleanList(data?.favourites, 200), recent: cleanList(data?.recent, MAX_RECENT) };
  } catch { return { favourites: [], recent: [] }; }
};

export const serializePrefs = (prefs: PromoPrefs): string => JSON.stringify({ favourites: prefs.favourites, recent: prefs.recent });

/** Adds the template to the favourites, or takes it out when it is already there. */
export const toggleFavourite = (prefs: PromoPrefs, id: string): PromoPrefs => ({
  ...prefs,
  favourites: prefs.favourites.includes(id) ? prefs.favourites.filter((entry) => entry !== id) : [...prefs.favourites, id],
});

/** The template just used goes to the front of the recent list; each appears once; only the last few are kept. */
export const markRecent = (prefs: PromoPrefs, id: string): PromoPrefs => ({ ...prefs, recent: [id, ...prefs.recent.filter((entry) => entry !== id)].slice(0, MAX_RECENT) });

/** A template that no longer exists is dropped from both lists, so a removed template leaves no empty card or stale chip. */
export const pruneUnknown = (prefs: PromoPrefs, templates: readonly Pick<PromoTemplate, 'id'>[]): PromoPrefs => {
  const known = new Set(templates.map((template) => template.id));
  return { favourites: prefs.favourites.filter((id) => known.has(id)), recent: prefs.recent.filter((id) => known.has(id)) };
};

/** The templates a chip shows. Recent keeps its order (latest first); the others keep the order of the list. */
export const filterTemplates = (templates: readonly PromoTemplate[], filter: PromoFilter, prefs: PromoPrefs): PromoTemplate[] => {
  if (filter === 'all') return [...templates];
  if (filter === 'favourites') return templates.filter((template) => prefs.favourites.includes(template.id));
  if (filter === 'recent') return prefs.recent.map((id) => templates.find((template) => template.id === id)).filter((template): template is PromoTemplate => Boolean(template));
  return templates.filter((template) => template.category === filter);
};

export type PromoChip = { filter: PromoFilter; label: string; count: number };

/** The chips: All, Favourites and Recent when there is something in them, and a chip for each category that has a template (no chip leads to an empty page). */
export const galleryChips = (templates: readonly PromoTemplate[], prefs: PromoPrefs): PromoChip[] => {
  const chips: PromoChip[] = [{ filter: 'all', label: 'All', count: templates.length }];
  const favourites = filterTemplates(templates, 'favourites', prefs).length;
  const recent = filterTemplates(templates, 'recent', prefs).length;
  if (favourites > 0) chips.push({ filter: 'favourites', label: 'Favourites', count: favourites });
  if (recent > 0) chips.push({ filter: 'recent', label: 'Recent', count: recent });
  for (const category of Object.keys(PROMO_CATEGORY_LABELS) as PromoCategory[]) {
    const count = templates.filter((template) => template.category === category).length;
    if (count > 0) chips.push({ filter: category, label: PROMO_CATEGORY_LABELS[category], count });
  }
  return chips;
};

/** "15 s, 9:16": the line under a card's name. */
export const cardFacts = (template: Pick<PromoTemplate, 'durationSec' | 'aspect'>): string => `${Math.round(template.durationSec)} s, ${template.aspect}`;

/** When the preview of a card is shown as a still: 0.8 s into the first scene, when its picture and words are on screen (inside the scene if it is shorter). */
export const posterTime = (template: Pick<PromoTemplate, 'durationSec' | 'scenes'>): number => {
  const first = template.scenes[0];
  return first ? Math.min(first.end - 0.01, Math.max(first.start + 0.8, 0.8)) : 0;
};

/** The time on a card's looping preview, from how long it has been playing: it runs through the template and starts again. */
export const loopTime = (template: Pick<PromoTemplate, 'durationSec'>, elapsedSeconds: number): number =>
  template.durationSec > 0 ? ((elapsedSeconds % template.durationSec) + template.durationSec) % template.durationSec : 0;
