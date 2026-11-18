/**
 * Which renderer a tool call is sent to.
 *
 * The renderer that registered the tools is the one that can run them, so it is addressed by
 * identity while it is alive. Before any registration the call falls back to a visible window,
 * then to the first one. Choosing by visibility alone was wrong: a minimized editor is not
 * visible, and with a hidden helper window around (the Midjourney agent's, the PDF renderer's)
 * the call went to a window that never answers.
 */
const pickToolTarget = (host, windows) => {
  if (host && !host.isDestroyed()) return host;
  const alive = (windows || []).filter((w) => !w.isDestroyed());
  const fallback = alive.find((w) => w.isVisible()) || alive[0];
  return fallback ? fallback.webContents : null;
};

module.exports = { pickToolTarget };
