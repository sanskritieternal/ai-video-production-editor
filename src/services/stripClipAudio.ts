// Removing the sound from a filmed clip. The work is done by the desktop app (ffmpeg, no
// re-encode); this side turns a clip address into a path inside the project folder.

/** "file:///F:/p/media/videos/shot_06_video.mp4?x=1" inside "F:\p" → "media/videos/shot_06_video.mp4". null when it is not inside. */
export const relativeClipPath = (projectPath: string | null | undefined, videoUrl: string | null | undefined): string | null => {
  if (!projectPath || !videoUrl) return null;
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
  if (!projectPath || !relativePath) return { ok: false, error: 'This clip is not a file inside the project folder.' };
  const bridge = typeof window !== 'undefined' ? window.electron?.media : undefined;
  if (!bridge) return { ok: false, error: 'Removing sound needs the desktop app.' };
  const result = await bridge.stripAudio({ folderPath: projectPath, relativePath });
  return result.ok ? { ok: true } : { ok: false, error: result.error || 'The sound could not be removed.' };
};
