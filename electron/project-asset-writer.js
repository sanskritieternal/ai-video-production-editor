const { createHash } = require('crypto');
const fs = require('fs/promises');
const path = require('path');

const hashBuffer = (value) => createHash('sha256').update(value).digest('hex');

const existingFileMatches = async (targetPath, value) => {
  let stats;
  try {
    stats = await fs.stat(targetPath);
  } catch (error) {
    if (error && error.code === 'ENOENT') return false;
    throw error;
  }
  if (!stats.isFile() || stats.size !== value.length) return false;

  const existingHash = createHash('sha256');
  const handle = await fs.open(targetPath, 'r');
  const chunk = Buffer.allocUnsafe(Math.min(1024 * 1024, Math.max(1, stats.size)));
  try {
    let offset = 0;
    while (offset < stats.size) {
      const { bytesRead } = await handle.read(chunk, 0, Math.min(chunk.length, stats.size - offset), offset);
      if (bytesRead === 0) return false;
      existingHash.update(chunk.subarray(0, bytesRead));
      offset += bytesRead;
    }
  } finally {
    await handle.close();
  }
  return existingHash.digest('hex') === hashBuffer(value);
};

const writeProjectAssetIfChanged = async (targetPath, data, encoding = 'utf8') => {
  const value = typeof data === 'string' ? Buffer.from(data, encoding) : Buffer.from(data);
  if (await existingFileMatches(targetPath, value)) return { written: false };
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, value);
  return { written: true };
};

module.exports = { existingFileMatches, writeProjectAssetIfChanged };
