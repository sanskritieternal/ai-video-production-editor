// A voice-line backend that lives in memory and can be made to fail, for the tests of voiceLineStore.ts and of the speaker that uses it.
import type { LineBackend, StoredLine } from './voiceLineStore.ts';
import type { AnswerBackend, StoredAnswer } from './voiceAnswerStore.ts';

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

/** The same for the answers of the transcription and translation services (voiceAnswerStore.ts). */
export const createMemoryAnswerBackend = () => {
  const answers = new Map<string, StoredAnswer>();
  const log: string[] = [];
  const fail = { list: false, read: false, write: 0, remove: false, clear: false };
  const backend: AnswerBackend = {
    list: async () => { log.push('list'); if (fail.list) throw new Error('no database'); return [...answers.values()].map((answer) => ({ key: answer.key, size: answer.value.length, savedAt: answer.savedAt, usedAt: answer.usedAt })); },
    read: async (key) => { log.push(`read ${key}`); if (fail.read) throw new Error('read failed'); return answers.get(key); },
    write: async (answer) => { log.push(`write ${answer.key}`); if (fail.write > 0) { fail.write -= 1; throw new Error('QuotaExceededError'); } answers.set(answer.key, { ...answer }); },
    touch: async (key, usedAt) => { log.push(`touch ${key}`); const answer = answers.get(key); if (answer) answer.usedAt = usedAt; },
    remove: async (keys) => { log.push(`remove ${keys.join(',')}`); if (fail.remove) throw new Error('remove failed'); for (const key of keys) answers.delete(key); },
    clear: async () => { log.push('clear'); if (fail.clear) throw new Error('clear failed'); answers.clear(); },
  };
  return { backend, answers, log, fail };
};
