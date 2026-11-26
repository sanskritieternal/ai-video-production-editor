// A project's pictures belong in files next to project.json, not inside it. A picture field the saver does not know
// about stays inline as a data: url, about 1 MB of text each, and every save has to write it again (this happened to the
// character sheet pictures and went unnoticed until the file was 14 MB: APP-096). This finds such strings so the save can
// say so. It only looks; it never rewrites a field, because the loader turns paths back into pictures only for the fields it knows.

export type InlineDataHit = { path: string; kilobytes: number };

/** About 75 KB of picture data; smaller strings (an icon, a tiny placeholder) are not worth a warning. */
export const INLINE_DATA_MIN_CHARS = 100_000;

const MAX_DEPTH = 14;

/** Every string in `value` that is a data: url of at least `minChars` characters, with where it sits (for example `$.references[0].turnaroundUrls.front`). */
export const findInlinePictureData = (value: unknown, minChars = INLINE_DATA_MIN_CHARS, limit = 200): InlineDataHit[] => {
  const hits: InlineDataHit[] = [];
  const walk = (node: unknown, path: string, depth: number) => {
    if (hits.length >= limit || depth > MAX_DEPTH) return;
    if (typeof node === 'string') {
      if (node.length >= minChars && node.startsWith('data:')) hits.push({ path, kilobytes: Math.round(node.length / 1024) });
      return;
    }
    if (Array.isArray(node)) { node.forEach((item, index) => walk(item, `${path}[${index}]`, depth + 1)); return; }
    if (node && typeof node === 'object') for (const key of Object.keys(node)) walk((node as Record<string, unknown>)[key], `${path}.${key}`, depth + 1);
  };
  walk(value, '$', 0);
  return hits;
};

export type InlineDataSummary = { count: number; megabytes: number; fields: string[] };

export const summarizeInlineData = (hits: InlineDataHit[]): InlineDataSummary | null => {
  if (hits.length === 0) return null;
  const kilobytes = hits.reduce((sum, hit) => sum + hit.kilobytes, 0);
  return { count: hits.length, megabytes: Math.round((kilobytes / 1024) * 10) / 10, fields: hits.slice(0, 5).map((hit) => hit.path) };
};

/** One plain sentence for the log. */
export const describeInlineData = (summary: InlineDataSummary): string => {
  const more = summary.count > summary.fields.length ? `, and ${summary.count - summary.fields.length} more` : '';
  return `${summary.count} picture${summary.count === 1 ? ' is' : 's are'} stored inside project.json (${summary.megabytes} MB) instead of as files, so every save rewrites ${summary.count === 1 ? 'it' : 'them'}. First: ${summary.fields.join(', ')}${more}. The saver does not know ${summary.count === 1 ? 'this field' : 'these fields'}; the project still opens.`;
};
