const path = require('path');
const { pathToFileURL } = require('url');

// relativePath here comes from the renderer, which an agent (MCP tools) or a project opened
// from elsewhere can influence — path.join alone does not stop '../../../etc/passwd'-style
// traversal out of the project folder. Every handler that reads/writes/deletes by relativePath
// must resolve through this first instead of joining the paths directly.
const resolveProjectPath = (rootPath, relativePath) => {
  const resolvedRoot = path.resolve(rootPath);
  const target = path.resolve(resolvedRoot, relativePath);
  const relation = path.relative(resolvedRoot, target);
  if (relation === '..' || relation.startsWith(`..${path.sep}`) || path.isAbsolute(relation)) {
    throw new Error(`Path "${relativePath}" escapes the project folder.`);
  }
  return target;
};

// Used when loading project.json back from disk, so relativePath here can come from a project
// file received from someone else, not just this app's own writes. A crafted mediaItem/reference
// path like '../../../../Users/x/.ssh/id_rsa' would otherwise resolve to a real file outside the
// project, get handed to the renderer as this "media item"'s url, and — if the user ever runs an
// AI action on it — have its contents read and sent to whatever provider is configured. Falls
// back to an empty URL (callers already treat a falsy path as "no media") instead of throwing,
// so one bad reference doesn't fail loading the rest of the project.
const toFileUrl = (rootPath, relativePath) => {
  try {
    return pathToFileURL(resolveProjectPath(rootPath, relativePath)).toString();
  } catch {
    return '';
  }
};

module.exports = { resolveProjectPath, toFileUrl };
