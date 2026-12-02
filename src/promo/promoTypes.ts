// Promo templates (APP-156, plan 36). A template is data: typed form fields, and scenes with layers that are placed by fractions of the picture, so
// the same template draws at any size. One renderer (promoRender.ts) draws it for the live preview and for the export, so they cannot drift apart.

export type PromoAspect = '9:16' | '16:9';

export type PromoCategory = 'agency' | 'business' | 'ecommerce' | 'apps' | 'personal' | 'saas';

/** What the form asks for. Slice B1 only needs the type; the form, the validation and the other kinds of field come in B2 and B3. */
export type PromoFieldKind = 'text' | 'longtext' | 'color' | 'image' | 'price' | 'list';

export type PromoField = {
  id: string;
  kind: PromoFieldKind;
  label: string;
  /** What the preview shows before the user has typed anything. */
  example?: string;
};

/** Fade in at the start of the layer's scene and out at its end. Seconds; 0 or a missing value is a cut. More kinds (slide, scale, wipe) come later. */
export type PromoFade = { type: 'fade'; enter?: number; exit?: number };

type LayerBase = {
  /** Where the layer sits, in percent of the picture: x and w of its width, y and h of its height. */
  x: number;
  y: number;
  w: number;
  h: number;
  animation?: PromoFade;
};

/** Text and colours may hold {{fieldId}} to take what the user typed, or the brand colour. */
export type PromoTextLayer = LayerBase & {
  kind: 'text';
  text: string;
  /** Size of the letters, in percent of the shorter side of the picture. */
  size: number;
  color: string;
  weight?: 400 | 600 | 700 | 800;
  align?: 'left' | 'center' | 'right';
  /** Vertical placement of the text block inside the box. */
  valign?: 'top' | 'middle' | 'bottom';
  /** Line height as a multiple of the size. */
  lineHeight?: number;
};

export type PromoShapeLayer = LayerBase & {
  kind: 'shape';
  color: string;
  /** Corner radius, in percent of the shorter side of the picture. */
  radius?: number;
};

/** A picture the user adds: `src` is {{fieldId}} of an image field. It fills the box ('cover' crops, 'contain' shows all of it); with no picture yet the box shows a grey stand-in. */
export type PromoImageLayer = LayerBase & {
  kind: 'image';
  src: string;
  fit?: 'cover' | 'contain';
  /** Corner radius, in percent of the shorter side of the picture. */
  radius?: number;
};

export type PromoLayer = PromoTextLayer | PromoShapeLayer | PromoImageLayer;

export type PromoScene = {
  /** Seconds from the start of the video. A scene is on screen from start up to end. */
  start: number;
  end: number;
  /** Drawn first, bottom to top. A background may be a colour or a {{field}}. */
  background?: string;
  layers: PromoLayer[];
};

export type PromoCaptionPosition = 'top' | 'middle' | 'bottom';

/** `offset` is in percent of the picture's height and moves a bottom or top caption towards the centre (more than 0) or the edge (less than 0). */
export type PromoCaptionPlacement = { position: PromoCaptionPosition; offset?: number };

export type PromoTemplate = {
  id: string;
  name: string;
  category: PromoCategory;
  aspect: PromoAspect;
  durationSec: number;
  /** One line for the gallery card: what the video shows. */
  summary?: string;
  /**
   * Where burned-in captions may go, when the template keeps text where the Reel Maker's captions would sit (APP-233). Left out, captions sit where the
   * Reel Maker puts them: on the bottom edge, in a vertical picture a fifth of the height up. src/promo/promoCaptions.ts checks the numbers.
   */
  captions?: PromoCaptionPlacement;
  background: string;
  fields: PromoField[];
  scenes: PromoScene[];
};

/** What the user typed, by field id. Colours are strings like #1B2430. */
export type PromoValues = Record<string, string>;

export const PROMO_SIZES: Record<PromoAspect, { width: number; height: number }> = {
  '9:16': { width: 1080, height: 1920 },
  '16:9': { width: 1920, height: 1080 },
};
