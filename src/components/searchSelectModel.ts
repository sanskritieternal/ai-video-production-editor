// The logic of the searchable dropdown (SearchSelect.tsx): filter by what is typed, group, and keep the last few choices on top.
// Pure, so node's test runner reads it.

export type SearchOption = {
  id: string;
  label: string;
  /** A heading the option is listed under (a provider, for example). */
  group?: string;
  /** A second line (what the option is good for). */
  hint?: string;
  /** A short mark next to the label ("4K", "Cheap"). */
  badge?: string;
  disabled?: boolean;
  /** Shown instead of the hint when the option is disabled ("Not supported by this model"). */
  disabledReason?: string;
};

export type SearchGroup = { heading: string; options: SearchOption[] };

const norm = (text: string): string => text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

/** Every typed word has to appear in the label, the group, the hint or the badge. An empty search keeps everything. */
export const filterOptions = (options: readonly SearchOption[], query: string): SearchOption[] => {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...options];
  return options.filter((option) => {
    const haystack = norm(`${option.label} ${option.group || ''} ${option.hint || ''} ${option.badge || ''} ${option.id}`);
    return words.every((word) => haystack.includes(word));
  });
};

export const RECENT_LIMIT = 4;
export const RECENT_HEADING = 'Recent';

/** Groups in the order they first appear; with no search, the recent choices are listed first under "Recent". */
export const groupOptions = (options: readonly SearchOption[], query: string, recentIds: readonly string[] = []): SearchGroup[] => {
  const shown = filterOptions(options, query);
  const groups: SearchGroup[] = [];
  const hasQuery = query.trim().length > 0;
  if (!hasQuery) {
    const recent = recentIds.map((id) => shown.find((option) => option.id === id)).filter((option): option is SearchOption => Boolean(option) && !option!.disabled).slice(0, RECENT_LIMIT);
    if (recent.length > 0) groups.push({ heading: RECENT_HEADING, options: recent });
  }
  for (const option of shown) {
    const heading = option.group || '';
    let group = groups.find((entry) => entry.heading === heading);
    if (!group) { group = { heading, options: [] }; groups.push(group); }
    group.options.push(option);
  }
  return groups;
};

/** The list of recent ids after one more choice: newest first, no repeats, at most RECENT_LIMIT. */
export const pushRecent = (recentIds: readonly string[], id: string): string[] => [id, ...recentIds.filter((entry) => entry !== id)].slice(0, RECENT_LIMIT);

/** The enabled options in the order they are shown, for the arrow keys. */
export const flatEnabled = (groups: readonly SearchGroup[]): SearchOption[] => {
  const seen = new Set<string>();
  const out: SearchOption[] = [];
  for (const group of groups) for (const option of group.options) {
    if (option.disabled || seen.has(option.id)) continue;
    seen.add(option.id);
    out.push(option);
  }
  return out;
};

/** The index after an arrow key, wrapping at both ends. */
export const stepIndex = (current: number, delta: 1 | -1, length: number): number => (length === 0 ? -1 : (current + delta + length) % length);

/** Does one model entry of the pipeline pages' own dropdowns (id, label, provider, goodFor, badge) match what is typed? */
export const modelMatches = (option: { id: string; label: string; provider?: string; goodFor?: string; badge?: string }, query: string): boolean =>
  filterOptions([{ id: option.id, label: option.label, group: option.provider, hint: option.goodFor, badge: option.badge }], query).length > 0;
