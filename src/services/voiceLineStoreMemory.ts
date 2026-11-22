// A voice-line backend that lives in memory and can be made to fail, for the tests of voiceLineStore.ts and of the speaker that uses it.
import type { LineBackend, StoredLine } from './voiceLineStore.ts';

export const createMemoryLineBackend = () => {
  const lines = new Map<string, StoredLine>();
  const log: string[] = [];
  const fail = { list: false, read: false, write: 0, remove: false, clear: false };
  const backend: LineBackend = {
    list: async () => { log.push('list'); if (fail.list) throw new Error('no database'); return [...lines.values()].map((line) => ({ key: line.key, size: line.bytes.byteLength, savedAt: line.savedAt, usedAt: line.usedAt })); },
    read: async (key) => { log.push(`read ${key}`); if (fail.read) throw new Error('read failed'); return lines.get(key); },
    write: async (line) => { log.push(`write ${line.key}`); if (fail.write > 0) { fail.write -= 1; throw new Error('QuotaExceededError'); } lines.set(line.key, { ...line, bytes: new Uint8Array(line.bytes) }); },
    touch: async (key, usedAt) => { log.push(`touch ${key}`); const line = lines.get(key); if (line) line.usedAt = usedAt; },
    remove: async (keys) => { log.push(`remove ${keys.join(',')}`); if (fail.remove) throw new Error('remove failed'); for (const key of keys) lines.delete(key); },
    clear: async () => { log.push('clear'); if (fail.clear) throw new Error('clear failed'); lines.clear(); },
  };
  return { backend, lines, log, fail };
};
