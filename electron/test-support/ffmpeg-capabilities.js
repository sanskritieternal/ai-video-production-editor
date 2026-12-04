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

module.exports = { filterNames, skipUnlessFilters };
