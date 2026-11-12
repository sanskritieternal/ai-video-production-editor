export interface StoryboardPdfDetailEntry {
  label: string;
  copy: string;
  mono?: boolean;
}

export interface StoryboardPdfDetailChunk extends StoryboardPdfDetailEntry {
  continued?: boolean;
}

export const splitStoryboardPdfText = (value: string, limit: number): string[] => {
  const text = value.trim();
  if (!text) return [];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > limit) {
    const window = remaining.slice(0, limit + 1);
    const breakAt = Math.max(window.lastIndexOf('\n'), window.lastIndexOf(' '));
    const end = breakAt > Math.floor(limit * 0.6) ? breakAt : limit;
    chunks.push(remaining.slice(0, end).trim());
    remaining = remaining.slice(end).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
};

export const planStoryboardPdfDetailPages = (
  entries: StoryboardPdfDetailEntry[],
  budget = 2300,
): StoryboardPdfDetailChunk[][] => {
  const pages: StoryboardPdfDetailChunk[][] = [[]];
  let used = 0;
  entries.forEach((entry) => {
    splitStoryboardPdfText(entry.copy, budget).forEach((copy, chunkIndex) => {
      const cost = copy.length + entry.label.length + 80;
      if (used > 0 && used + cost > budget) {
        pages.push([]);
        used = 0;
      }
      pages[pages.length - 1].push({ ...entry, copy, continued: chunkIndex > 0 });
      used += cost;
    });
  });
  return pages.filter((page) => page.length > 0);
};
