/**
 * The ffmpeg `ass` filter for burning captions in: the subtitle file, and (when the bundled caption fonts are there) the folder libass
 * may take fonts from, so Bebas Neue, Kalam, Noto Naskh Arabic and the others in resources/fonts/captions are found on any computer.
 * Pure code: the main process passes the paths in.
 */

/** A value inside single quotes in an ffmpeg filter graph: a drive letter's colon is escaped, and a quote in the path closes and reopens the quotes. */
export const quoteFilterValue = (value: string): string => `'${String(value).replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "'\\''")}'`;

/**
 * `file` is given as the caller will run it: a name relative to ffmpeg's working folder (the reel export writes captions.ass there), or an
 * absolute path. `fontsDir` is the folder of bundled fonts, or nothing.
 */
export const assFilter = (file: string, fontsDir?: string | null): string => {
  const name = /^[A-Za-z0-9_.-]+$/.test(file) ? file : quoteFilterValue(file);
  return fontsDir ? `ass=${name}:fontsdir=${quoteFilterValue(fontsDir)}` : `ass=${name}`;
};
