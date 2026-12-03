// The font the preview draws Hindi with (APP-156): the same Noto Sans Devanagari file the export registers with the canvas module (resources/fonts/promo,
// electron/promo-fonts.js), so the preview and the export put the same letters on the same lines on every computer. The font stack of promoRender.ts names it.
//
// The face is declared with weight 400 only, on purpose. The file is a variable font; declared with its whole weight range a browser draws the heavier
// weights as real bolder letters, which are about 11% wider than the regular ones, while the canvas module of the export draws the default instance at every
// weight (thickened for the heavier ones, the same widths). With the one weight the browser thickens the letters the same way, so a text breaks into the
// same lines in the preview as in the exported video. (Measured in the Browser pane 2026-12-03: 838 px at every weight with the one weight, 838 to 935 px
// from weight 400 to 800 with the range.)
import { useEffect, useState } from 'react';
import fontUrl from '../../resources/fonts/promo/NotoSansDevanagari-Variable.ttf?url';

export const PROMO_DEVANAGARI_FAMILY = 'Noto Sans Devanagari';

let loading: Promise<boolean> | null = null;

/** Loads the bundled font into the page once. Resolves to true when it is there, false when this page cannot load it (the stack then falls back to the system's fonts). */
export const loadPromoFonts = (): Promise<boolean> => {
  if (loading) return loading;
  loading = (async () => {
    try {
      if (typeof document === 'undefined' || typeof FontFace === 'undefined') return false;
      const face = new FontFace(PROMO_DEVANAGARI_FAMILY, `url("${fontUrl}") format("truetype")`, { weight: '400', style: 'normal' });
      await face.load();
      document.fonts.add(face);
      return true;
    } catch {
      return false;
    }
  })();
  return loading;
};

/** True once the bundled font is loaded: a canvas drawn before that used another font, so a preview adds this to what makes it draw again. */
export const usePromoFonts = (): boolean => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void loadPromoFonts().then((ok) => { if (alive && ok) setReady(true); });
    return () => { alive = false; };
  }, []);
  return ready;
};
