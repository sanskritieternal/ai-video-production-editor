const fs = require('fs');
const path = require('path');

// A killed export leaves its half-made ".tmp-base-*" file in the exports folder (audit E-013).
// Before a new export starts, files like that which nobody has touched for a while are removed. Returns how many were removed.
const STALE_MS = 60 * 60 * 1000;

const sweepStaleExportTemps = (exportDir, maxAgeMs = STALE_MS, now = Date.now(), fileSystem = fs) => {
  let removed = 0;
  let names = [];
  try { names = fileSystem.readdirSync(exportDir); } catch { return 0; }
  for (const name of names) {
    if (!name.startsWith('.tmp-base-')) continue;
    const file = path.join(exportDir, name);
    try {
      const stat = fileSystem.statSync(file);
      if (!stat.isFile() || now - stat.mtimeMs < maxAgeMs) continue;
      fileSystem.unlinkSync(file);
      removed += 1;
    } catch { /* in use or already gone */ }
  }
  return removed;
};

module.exports = { STALE_MS, sweepStaleExportTemps };
