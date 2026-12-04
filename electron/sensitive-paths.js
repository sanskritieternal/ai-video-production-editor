const path = require('path');

/**
 * Channels that take an absolute path from the page (project:readFile, prepareVideoForEditing, openFolder) read whatever
 * they are pointed at. A page compromised by a hostile project file or a bad dependency could use that to read ssh keys,
 * cloud credentials, browser profiles or this app's own connection token. This does not try to list what the editor MAY
 * read (media comes from anywhere the user keeps it); it refuses the places that never hold media and always hold secrets.
 */

const HOME_SECRET_DIRS = [
  '.ssh', '.gnupg', '.aws', '.azure', '.kube', '.docker', '.password-store',
  '.config/gcloud', '.config/gh', '.config/google-chrome', '.config/chromium', '.config/BraveSoftware', '.mozilla',
  '.ai-video-production-editor', // the local tool server's connection file with its token
  'Library/Keychains', 'Library/Application Support/Google/Chrome', 'Library/Application Support/Firefox',
  'Library/Application Support/BraveSoftware', 'Library/Cookies',
  'AppData/Roaming/Microsoft/Credentials', 'AppData/Roaming/Microsoft/Protect', 'AppData/Roaming/Mozilla',
  'AppData/Local/Google/Chrome', 'AppData/Local/Microsoft/Edge', 'AppData/Local/BraveSoftware',
];
const HOME_SECRET_FILES = ['.netrc', '.npmrc', '.git-credentials', '.pgpass', '.env', '.bash_history', '.zsh_history'];
const POSIX_SYSTEM_DIRS = ['/etc', '/proc', '/sys', '/dev', '/boot', '/root'];
const WINDOWS_SYSTEM_DIRS = ['windows/system32/config', 'windows/system32/drivers/etc', 'programdata/microsoft/crypto'];
// Inside this app's own data folder, only the media cache is ever read by the page.
const USER_DATA_ALLOWED = ['media-cache'];

const fold = (value, platform) => {
  const cleaned = String(value).replace(/\\/g, '/').replace(/\/+/g, '/').replace(/\/$/, '');
  return platform === 'win32' || platform === 'darwin' ? cleaned.toLowerCase() : cleaned;
};
const within = (parent, child) => child === parent || child.startsWith(`${parent}/`);

/**
 * Returns why `target` must not be read, or null. `context` = { home, userData, platform } (platform defaults to this one).
 * Pass a path that is already resolved (use fs.realpath first, so a symlink cannot hide the real place).
 */
const sensitiveReadReason = (target, context = {}) => {
  const platform = context.platform || process.platform;
  if (typeof target !== 'string' || target.length === 0 || target.includes('\0')) return 'Not a valid file path.';
  const isWindowsStyle = platform === 'win32';
  const pathApi = isWindowsStyle ? path.win32 : path.posix;
  if (!pathApi.isAbsolute(target)) return 'Only absolute file paths can be read here.';
  const resolved = fold(pathApi.normalize(target), platform);

  if (context.userData) {
    const userData = fold(pathApi.normalize(context.userData), platform);
    if (within(userData, resolved) && !USER_DATA_ALLOWED.some((name) => within(`${userData}/${name}`, resolved))) {
      return 'That file belongs to the editor itself and is not media.';
    }
  }
  if (context.home) {
    const home = fold(pathApi.normalize(context.home), platform);
    if (within(home, resolved)) {
      for (const dir of HOME_SECRET_DIRS) {
        if (within(`${home}/${fold(dir, platform)}`, resolved)) return 'That folder holds credentials or private data, not media.';
      }
      for (const file of HOME_SECRET_FILES) {
        if (resolved === `${home}/${fold(file, platform)}`) return 'That file holds credentials, not media.';
      }
    }
  }
  if (isWindowsStyle) {
    const withoutDrive = resolved.replace(/^[a-z]:/, '');
    for (const dir of WINDOWS_SYSTEM_DIRS) if (within(`/${dir}`, withoutDrive)) return 'That is a system folder, not media.';
  } else {
    for (const dir of POSIX_SYSTEM_DIRS) if (within(dir, resolved)) return 'That is a system folder, not media.';
  }
  return null;
};

module.exports = { sensitiveReadReason };
