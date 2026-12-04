const { spawnSync } = require('child_process');
const fs = require('fs');

/**
 * Some static ffmpeg builds (the Linux one from npm's ffmpeg-static) have no drawtext filter. A test that burns text in
 * cannot pass there for a reason that is not a bug in the app, so it reports why it was skipped instead of failing.
 */
const filterNames = (binary) => {
  if (!binary || !fs.existsSync(binary)) return new Set();
  const result = spawnSync(binary, ['-hide_banner', '-filters'], { encoding: 'utf8' });
  const names = new Set();
  for (const line of String(result.stdout || '').split('\n')) {
    const match = line.match(/^\s*[T.][S.][C.]\s+(\S+)\s/);
    if (match) names.add(match[1]);
  }
  return names;
};

/** Returns a skip reason string (truthy) when any filter is missing, else false: usable as node:test's `skip`. */
const skipUnlessFilters = (binary, ...needed) => {
  if (!binary || !fs.existsSync(binary)) return 'no ffmpeg binary (run npm ci without --ignore-scripts)';
  const have = filterNames(binary);
  const missing = needed.filter((name) => !have.has(name));
  return missing.length ? `this ffmpeg build has no ${missing.join(', ')} filter` : false;
};

/** The major version of an ffmpeg binary (6, 7, ...), or 0 when it cannot be read. */
const ffmpegMajorVersion = (binary) => {
  if (!binary || !fs.existsSync(binary)) return 0;
  const result = spawnSync(binary, ['-version'], { encoding: 'utf8' });
  const match = /ffmpeg version [nN]?(\d+)\./.exec(String(result.stdout || ''));
  return match ? Number(match[1]) : 0;
};

/**
 * Whether a font family is installed on this computer. The caption tests that compare a bundled stand-in with the real Windows
 * font need that font; Windows has it, other systems usually do not.
 */
const systemHasFontFamily = (family) => {
  if (process.platform === 'win32') return true;
  const result = spawnSync('fc-list', [':', 'family'], { encoding: 'utf8' });
  if (result.error || result.status !== 0) return false;
  return String(result.stdout).split('\n').some((line) => line.split(',').some((name) => name.trim().toLowerCase() === family.toLowerCase()));
};

module.exports = { filterNames, skipUnlessFilters, ffmpegMajorVersion, systemHasFontFamily };
