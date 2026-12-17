import type { MediaItem, TimelineClip } from '../types';

// APP-950: a sound made in this session (the Voice page, or voice_speak through REST/MCP) lives at a blob: address until the project is
// reopened. Saving writes the file into media/audio, but the page keeps the blob: address, and the FFmpeg export (which runs in the main
// process and cannot read a blob:) found no file and refused every voice clip as "source file is missing or offline". Before an export
// is handed to the main process, each such item that a clip uses is written into the project folder once and given its file address.

export type SessionMediaCollector = (input: { folderPath: string; item: Pick<MediaItem, 'id' | 'name' | 'type' | 'url' | 'source' | 'generatedBy' | 'prompt' | 'duration'> }) => Promise<{ url: string }>;

type ExportProject = { timelineClips: TimelineClip[]; mediaItems: MediaItem[] };

const IN_PAGE = /^(blob|data):/i;

/** True for an address only this page can read: the main process cannot open it. */
export const isInPageAddress = (url: unknown): url is string => typeof url === 'string' && IN_PAGE.test(url);

// One file per sound per project folder: an export run twice does not write the sound twice.
const written = new Map<string, string>();

const cacheKey = (folderPath: string, item: MediaItem) => `${folderPath}|${item.id}|${/^blob:/i.test(item.url) ? item.url : `data:${item.url.length}`}`;

/** Forgets what was written (tests, and a project that was closed). */
export const resetSessionMediaCache = (): void => { written.clear(); };

/**
 * Returns the project with every in-page sound, picture or clip that a timeline clip uses pointing at a file in the project folder.
 * Items that already have a file address (or a saved path) are left alone, and so are items that no enabled clip uses.
 * If one cannot be written it is left as it was, so the export's own check names it.
 */
export const bindSessionMediaForExport = async <P extends ExportProject>(
  folderPath: string,
  project: P,
  collect: SessionMediaCollector,
): Promise<P> => {
  if (!folderPath) return project;
  const used = new Set((project.timelineClips || []).filter((clip) => clip && clip.disabled !== true).map((clip) => clip.mediaId));
  const pending = (project.mediaItems || []).filter((item) => used.has(item.id) && isInPageAddress(item.url) && !(item as { path?: string }).path);
  if (pending.length === 0) return project;
  const replaced = new Map<string, string>();
  for (const item of pending) {
    const key = cacheKey(folderPath, item);
    let url = written.get(key);
    if (!url) {
      try {
        const collected = await collect({
          folderPath,
          item: { id: item.id, name: item.name, type: item.type, url: item.url, source: item.source, generatedBy: item.generatedBy, prompt: item.prompt, duration: item.duration },
        });
        url = collected.url;
        written.set(key, url);
      } catch {
        continue;
      }
    }
    replaced.set(item.id, url);
  }
  if (replaced.size === 0) return project;
  return { ...project, mediaItems: project.mediaItems.map((item) => (replaced.has(item.id) ? { ...item, url: replaced.get(item.id)! } : item)) };
};
