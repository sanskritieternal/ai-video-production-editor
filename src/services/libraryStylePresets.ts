/**
 * The Script Generator Library's styles as one more group of the image page's style picker (APP-246, second step). The styles live in the
 * Library's own store (the same one the Look page reads); they are loaded once when a picker opens and kept for the next one. A style picked here is
 * resolved with `findLibraryStylePreset`, so the picture prompt gets its look line even though the style is not in the app's own list.
 */
import { useEffect, useState } from 'react';
import { presetsFromStyles, type LibraryPreset } from '../scriptgen/styleLooks';

let cache: LibraryPreset[] = [];
let loading: Promise<LibraryPreset[]> | null = null;

export const loadLibraryStylePresets = (): Promise<LibraryPreset[]> => {
  if (!loading) {
    loading = (async () => {
      try {
        const { getScriptGenStore } = await import('../workspaces/script-generator/useLibrary');
        const { seedLibraryIfEmpty } = await import('../scriptgen/seed');
        const store = getScriptGenStore();
        try { await seedLibraryIfEmpty(store); } catch { /* an empty Library just shows no group */ }
        cache = presetsFromStyles(await store.styles.list());
      } catch { cache = []; }
      return cache;
    })();
    // A later open reads the Library again, so a style edited in the meantime shows its new line.
    loading.then(() => { setTimeout(() => { loading = null; }, 0); }, () => { loading = null; });
  }
  return loading;
};

export const findLibraryStylePreset = (id: string | null | undefined): LibraryPreset | undefined => (id ? cache.find((preset) => preset.id === id) : undefined);

export const useLibraryStylePresets = (): LibraryPreset[] => {
  const [list, setList] = useState<LibraryPreset[]>(cache);
  useEffect(() => {
    let on = true;
    void loadLibraryStylePresets().then((loaded) => { if (on) setList(loaded); });
    return () => { on = false; };
  }, []);
  return list;
};
