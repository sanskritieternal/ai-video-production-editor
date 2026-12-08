// Audit F-015: the in-app world viewer is a frame, and the editor page only lets frames show the World Labs viewer (see frame-src in studio.html).
// The address comes from a provider's reply or from a saved world, so it is checked here before it is put in the frame.
export const isWorldViewerUrl = (value: string | null | undefined): boolean => {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && (url.hostname === 'worldlabs.ai' || url.hostname.endsWith('.worldlabs.ai'));
  } catch {
    return false;
  }
};
