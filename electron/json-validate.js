const stripBom = (value) => (value && value.charCodeAt(0) === 0xfeff ? value.slice(1) : value);

/** Shared by the main process and json-worker.js, so both validate project.json the same way. */
const parseProjectJson = (raw, sourceLabel = 'project.json') => {
  try {
    const value = JSON.parse(stripBom(raw));
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('the root value must be an object');
    }
    return value;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid JSON in ${sourceLabel}: ${reason}`);
  }
};

module.exports = { parseProjectJson };
