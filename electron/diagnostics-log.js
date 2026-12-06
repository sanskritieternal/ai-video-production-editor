const fs = require('fs');

// Keeps the diagnostics log from growing without end (audit F-043): above maxBytes the old log is kept once as <name>.1 and a new one starts.
const MAX_LOG_BYTES = 5 * 1024 * 1024;

const rotateIfLarge = (logPath, maxBytes = MAX_LOG_BYTES, fileSystem = fs) => {
  try {
    if (fileSystem.statSync(logPath).size <= maxBytes) return false;
    try { fileSystem.rmSync(`${logPath}.1`, { force: true }); } catch { /* nothing to replace */ }
    fileSystem.renameSync(logPath, `${logPath}.1`);
    return true;
  } catch {
    return false;
  }
};

module.exports = { MAX_LOG_BYTES, rotateIfLarge };
