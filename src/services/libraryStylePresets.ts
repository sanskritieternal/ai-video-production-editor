/**
 * The Script Generator Library's styles as one more group of the image page's style picker (APP-246, second step), and their variations as presets
 * that are not listed but can be picked on the style's own card (third step). The styles live in the Library's own store (the same one the Look page
 * reads); they are loaded once when a picker opens and kept for the next one. A style or variation picked here is resolved with
 * `findLibraryStylePreset`, so the picture prompt gets its look line (and its "keep out of the picture" line) even though it is not in the app's own list.
 */
import { useEffect, useState } from 'react';
import { presetFromVariation, presetsFromStyles, variationLooksOf, type LibraryPreset } from '../scriptgen/styleLooks';
import type { StyleVariation, VisualStyle } from '../scriptgen/types';

let cache: LibraryPreset[] = [];
let variationCache = new Map<string, LibraryPreset>();
let variationsOfStyle = new Map<string, LibraryPreset[]>();
let loading: Promise<LibraryPreset[]> | null = null;

/** The Library's styles with the written variation types, read fresh from the Library's store (an empty Library is seeded first). Empty lists when this device has no Library. */
export const loadLibraryLookSource = async (): Promise<{ styles: VisualStyle[]; variations: StyleVariation[] }> => {
  try {
    const { getScriptGenStore } = await import('../workspaces/script-generator/useLibrary');
    const { seedLibraryIfEmpty } = await import('../scriptgen/seed');
    const store = getScriptGenStore();
    try { await seedLibraryIfEmpty(store); } catch { /* an empty Library just shows no group */ }
    const [styles, settings] = await Promise.all([store.styles.list(), store.getSettings()]);
    return { styles, variations: settings.variations ?? [] };
  } catch { return { styles: [], variations: [] }; }
};

export const loadLibraryStylePresets = (): Promise<LibraryPreset[]> => {
  if (!loading) {
    loading = (async () => {
      const source = await loadLibraryLookSource();
      cache = presetsFromStyles(source.styles);
      const byId = new Map<string, LibraryPreset>();
      const byStyle = new Map<string, LibraryPreset[]>();
      for (const style of source.styles) {
        const presets = variationLooksOf(style, source.variations).map(presetFromVariation);
        if (!presets.length) continue;
        for (const preset of presets) byId.set(preset.id, preset);
        byStyle.set(presets[0].id.split('--')[0], presets);
      }
      variationCache = byId;
      variationsOfStyle = byStyle;
      return cache;
    })();
    // A later open reads the Library again, so a style edited in the meantime shows its new line.
    loading.then(() => { setTimeout(() => { loading = null; }, 0); }, () => { loading = null; });
  }
  return loading;
};

/** A Library style or one of its variations by id (the same ids as the looks of the World page), or undefined. */
export const findLibraryStylePreset = (id: string | null | undefined): LibraryPreset | undefined => (id ? cache.find((preset) => preset.id === id) ?? variationCache.get(id) : undefined);

export const useLibraryStylePresets = (): LibraryPreset[] => {
  const [list, setList] = useState<LibraryPreset[]>(cache);
  useEffect(() => {
    let on = true;
    void loadLibraryStylePresets().then((loaded) => { if (on) setList(loaded); });
    return () => { on = false; };
  }, []);
  return list;
};

/** The variations of one Library style (by its look id, "sg-vs-01"), for the card of a picked style. Empty for anything that is not a Library style. */
export const useLibraryVariationPresets = (styleLookId: string): LibraryPreset[] => {
  const [list, setList] = useState<LibraryPreset[]>(() => variationsOfStyle.get(styleLookId) ?? []);
  useEffect(() => {
    let on = true;
    if (!styleLookId.startsWith('sg-')) { setList([]); return () => { on = false; }; }
    void loadLibraryStylePresets().then(() => { if (on) setList(variationsOfStyle.get(styleLookId) ?? []); });
    return () => { on = false; };
  }, [styleLookId]);
  return list;
};
