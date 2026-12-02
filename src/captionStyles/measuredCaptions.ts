import type { StyledAssOptions } from './captionStylesAss.ts';

/**
 * Rounded caption boxes need each line measured in the look's font, and only the main process can read the font files. A caption file made in
 * the page (the Voice page's ASS files) is built by synchronous code, so it is built twice: the first pass only records which lines it would
 * measure, the answers come from the main process in one batch, and the second pass builds the file with them. Without the desktop bridge, or
 * when the main process cannot answer, the file is built once with no measurer, so a rounded look keeps the square box.
 */

type Measure = NonNullable<StyledAssOptions['measureLine']>;
type Ask = { text: string; family: string; bold: boolean; italic: boolean; size: number };
type Bridge = { measure?: (lines: Ask[]) => Promise<{ ok: boolean; metrics?: Array<ReturnType<Measure>>; error?: string }> };

const keyOf = (ask: Ask): string => `${ask.size}|${ask.bold ? 1 : 0}${ask.italic ? 1 : 0}|${ask.family}|${ask.text}`;

export const withLineMeasures = async <T>(
  build: (measureLine: Measure | undefined) => T,
  bridge: Bridge | undefined = typeof window !== 'undefined' ? window.electron?.captionFonts : undefined,
): Promise<T> => {
  if (!bridge?.measure) return build(undefined);
  const asked = new Map<string, Ask>();
  build((text, font) => {
    const ask: Ask = { text, family: font.family, bold: font.bold, italic: font.italic, size: font.size };
    asked.set(keyOf(ask), ask);
    return null;
  });
  if (!asked.size) return build(undefined);
  const list = [...asked.values()];
  try {
    const reply = await bridge.measure(list);
    if (!reply?.ok || !Array.isArray(reply.metrics) || reply.metrics.length !== list.length) return build(undefined);
    const table = new Map(list.map((ask, index) => [keyOf(ask), reply.metrics![index] ?? null] as const));
    if (![...table.values()].some(Boolean)) return build(undefined);
    return build((text, font) => table.get(keyOf({ text, family: font.family, bold: font.bold, italic: font.italic, size: font.size })) ?? null);
  } catch {
    return build(undefined);
  }
};
