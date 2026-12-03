/**
 * The Script Generator Library's music styles for the project's own shot editor (APP-252): a shot's music cue can be picked from the same list the
 * wizard's shot step offers. They are read once when a shot card opens and kept for the next one.
 */
import { useEffect, useState } from 'react';
import type { MusicStyle } from '../scriptgen/types';

let cache: MusicStyle[] = [];
let loading: Promise<MusicStyle[]> | null = null;

export const loadLibraryMusic = (): Promise<MusicStyle[]> => {
  if (!loading) {
    loading = (async () => {
      try {
        const { getScriptGenStore } = await import('../workspaces/script-generator/useLibrary');
        const { seedMusicIfNeeded } = await import('../scriptgen/music');
        const store = getScriptGenStore();
        try { await seedMusicIfNeeded(store); } catch { /* an empty list just shows only "Write my own" */ }
        cache = [...(await store.music.list())].sort((a, b) => `${a.group} ${a.name}`.localeCompare(`${b.group} ${b.name}`));
      } catch { cache = []; }
      return cache;
    })();
    loading.then(() => { setTimeout(() => { loading = null; }, 0); }, () => { loading = null; });
  }
  return loading;
};

export const useLibraryMusic = (): MusicStyle[] => {
  const [list, setList] = useState<MusicStyle[]>(cache);
  useEffect(() => {
    let on = true;
    void loadLibraryMusic().then((loaded) => { if (on) setList(loaded); });
    return () => { on = false; };
  }, []);
  return list;
};
