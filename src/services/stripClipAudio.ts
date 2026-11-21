// Removing the sound from a filmed clip. The work is done by the desktop app (ffmpeg, no
// re-encode); this side turns a clip address into a path inside the project folder.

/**
 * Where a shot's clip is saved in the project folder. Right after filming, the shot's address is still the video
 * data itself (a data: address) and the file is written under this name, so a read-only check can use it.
 */
export const savedClipPathForShot = (shotNumber: number): string => `media/videos/storyboards/shot_${String(shotNumber).padStart(2, '0')}_video.mp4`;

/** The saved clip as a file address, so the exporter can find a clip that is still a data address in memory. */
export const savedClipFileUrl = (projectPath: string | null | undefined, shotNumber: number): string | undefined => {
  if (!projectPath) return undefined;
  const root = String(projectPath).replace(/\\/g, '/').replace(/\/+$/, '').replace(/^\/+/, '');
  return encodeURI(`file:///${root}/${savedClipPathForShot(shotNumber)}`);
};

/** "file:///F:/p/media/videos/shot_06_video.mp4?x=1" inside "F:\p" → "media/videos/shot_06_video.mp4". null when it is not inside. */
export const relativeClipPath = (projectPath: string | null | undefined, videoUrl: string | null | undefined, shotNumber?: number): string | null => {
  if (!projectPath || !videoUrl) return null;
  if (/^data:video\//i.test(String(videoUrl)) && Number.isFinite(shotNumber)) return savedClipPathForShot(Number(shotNumber));
  let path = String(videoUrl).split('?')[0].split('#')[0];
  if (/^file:\/\//i.test(path)) {
    try { path = decodeURIComponent(new URL(path).pathname); } catch { return null; }
    if (/^\/[A-Za-z]:\//.test(path)) path = path.slice(1);
  } else if (/^[a-z]+:\/\//i.test(path) || /^data:/i.test(path)) {
    return null;
  }
  const normalize = (value: string) => value.replace(/\\/g, '/').replace(/\/+$/, '');
  const root = normalize(projectPath);
  const full = normalize(path);
  if (full.toLowerCase().startsWith(`${root.toLowerCase()}/`)) return full.slice(root.length + 1);
  return null;
};

export type StripResult = { ok: boolean; error?: string };

export const stripClipAudio = async (projectPath: string | null | undefined, videoUrl: string | null | undefined): Promise<StripResult> => {
  const relativePath = relativeClipPath(projectPath, videoUrl);
  if (/^data:/i.test(String(videoUrl || ''))) return { ok: false, error: 'This clip has just been filmed and is not saved in the project folder yet. Wait for the project to save, reopen it, then try again.' };
  if (!projectPath || !relativePath) return { ok: false, error: 'This clip is not a file inside the project folder.' };
  const bridge = typeof window !== 'undefined' ? window.electron?.media : undefined;
  if (!bridge) return { ok: false, error: 'Removing sound needs the desktop app.' };
  const result = await bridge.stripAudio({ folderPath: projectPath, relativePath });
  return result.ok ? { ok: true } : { ok: false, error: result.error || 'The sound could not be removed.' };
};
