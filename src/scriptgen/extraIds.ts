// APP-247: which extras a brief asks for, and what the file of an extra is called. No imports, so the extras code and the builder can both use it.

/** The ids in the brief's `extras` value: `none`, `youtube`, or a list such as `youtube, instagram-caption` (commas, semicolons, plus signs or spaces between). */
export const wantedExtraIds = (value: string | undefined | null): string[] => {
  const ids = String(value ?? '').toLowerCase().split(/[\s,;+]+/).map((part) => part.trim()).filter((part) => part && part !== 'none');
  return [...new Set(ids)];
};

/** The extra that is built into the app: its form, its AI draft and its checks are code (the old generator's own). */
export const isYoutubeId = (id: string): boolean => id.trim().toLowerCase() === 'youtube';

/** The value of the brief's `extras` for a list of ids ("none" when there is none). */
export const extrasValue = (ids: string[]): string => (ids.length ? ids.join(', ') : 'none');

/** `Extras/Instagram_caption.md` for an extra called "Instagram caption": letters and digits, the rest an underscore. */
export const extraFileName = (extra: { id: string; name: string }): string => {
  const base = extra.name.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || extra.id.replace(/[^A-Za-z0-9]+/g, '_');
  return `Extras/${base}.md`;
};
