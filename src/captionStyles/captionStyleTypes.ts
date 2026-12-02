/**
 * A caption look is data, not code (plan 35, future-improvements/35-caption-style-library.md).
 * Every look here is drawn again with our own name; none copies another product's style names.
 */

export type CaptionPosition = 'top' | 'middle' | 'bottom';

/** How a cue arrives. `typewriter` shows each word when it is said. */
export type CaptionAnimation = 'none' | 'fade' | 'pop' | 'slide-up' | 'typewriter';

/**
 * What the word being said looks like. `word-colour` sweeps the highlight colour through the word (ASS karaoke),
 * `word-pop` makes it bigger and coloured, `word-box` puts a coloured block behind it.
 */
export type CaptionHighlightMode = 'none' | 'word-colour' | 'word-pop' | 'word-box';

/** `ass` looks burn in through the ffmpeg ass filter. `canvas` looks (glow, rounded boxes, hand-drawn lines) need the canvas renderer. */
export type CaptionRenderer = 'ass' | 'canvas';

/**
 * A soft glow behind the text (plan 46). It is drawn as a blurred copy of the same line under the sharp text, so it needs no measuring
 * and the line keeps the shaping and the right-to-left order it has without a glow. A look has a glow or a box, not both.
 */
export type CaptionGlow = {
  /** Glow colour, #RRGGBB. */
  colour: string;
  /** How far it spreads, as a percent of the text size (5 to 60). */
  radius: number;
  /** How strong it is, 10 (faint) to 100 (solid). */
  strength: number;
};

export type CaptionStyle = {
  id: string;
  name: string;
  /** One short line: what it suits. */
  bestFor: string;
  /** Font family. Must exist on the computer that renders (see captionStyleFonts). */
  font: string;
  /**
   * An open-licence stand-in for `font` that ships with the app (resources/fonts/captions), used wherever the renderer has the bundled fonts next
   * to the subtitle file (the Export page and Reel Maker renders), so the look is drawn the same on a computer without the Windows font. Without
   * the bundled fonts (the Voice page's ASS file travels to other programs) the look keeps `font`. `scale` makes the stand-in as tall as the
   * font it replaces: libass sizes a font from its whole line height, so two faces at the same ASS size draw at different heights (measured with
   * the real ffmpeg, cap height of the original over the stand-in).
   */
  bundledFont?: { family: string; scale: number };
  /** Text size as a percent of the shorter side of the picture (5.4 is the old single look). */
  size: number;
  bold: boolean;
  italic?: boolean;
  uppercase: boolean;
  /** Text colour, #RRGGBB. */
  primary: string;
  /** Colour of the word being said, #RRGGBB. */
  highlight: string;
  /** Outline colour, #RRGGBB. */
  outline: string;
  /** Outline width as a percent of the text size (0 for none). */
  outlineWidth: number;
  /** Shadow distance as a percent of the text size (0 for none). */
  shadow: number;
  /** A solid block behind the line. Always opaque: libass draws one box per letter, so a see-through box shows dark stripes where they overlap. */
  box?: { colour: string; padding: number };
  /** A soft glow behind the text (not together with a box). */
  glow?: CaptionGlow;
  /**
   * Round the corners of the box (plan 46, slice 2). `radius` is a percent of the box height (50 is a pill). The box is then drawn as one vector
   * shape behind the line, sized from the measured width of the line, so it is only drawn where the renderer can measure the line (a Latin line,
   * with `measureLine` given); every other line keeps the square box of `box`. Needs `box`.
   */
  roundedBox?: { radius: number };
  position: CaptionPosition;
  /** Extra distance from the edge, percent of the picture height (positive moves the text inwards). */
  offset?: number;
  /** Most words on screen at once. */
  wordsPerLine: number;
  animation: CaptionAnimation;
  highlightMode: CaptionHighlightMode;
  renderer: CaptionRenderer;
  /** How the look treats Arabic-script text (Urdu, Arabic, Persian). Decided by burning real Urdu and Arabic lines and looking (see captionStyleRtl.test). */
  rtl: CaptionRtlSupport;
};

/**
 * `good`: the look's own font has Arabic letters, so Urdu and Arabic are drawn in the look. `fallback`: the font has no Arabic letters, so
 * the renderer draws them in a substitute face (joined and in the right order, but not the look's own letters). `avoid`: the look pulls
 * Arabic letters apart (a monospace face), so it is not advised.
 */
export type CaptionRtlSupport = 'good' | 'fallback' | 'avoid';

/** The few things a person changes on top of a look, saved as a per-project preset. */
export type CaptionStyleOverrides = Partial<Pick<CaptionStyle, 'primary' | 'highlight' | 'outline' | 'size' | 'position' | 'wordsPerLine' | 'uppercase'>>;
