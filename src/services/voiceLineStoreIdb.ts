// The browser database behind voiceLineStore.ts (the app's window has one; the tests use a Map). Two stores: a small index
// of what is kept (read at start, so the sound is never loaded just to count lines) and the lines themselves.
import type { LineBackend, LineInfo, StoredLine } from './voiceLineStore';

const DATABASE = 'ai-video-voice-lines';
const VERSION = 1;
const INDEX = 'index';
const LINES = 'lines';

const asRequest = <T>(request: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error || new Error('The browser database refused the request.'));
});

export const createIdbLineBackend = (factory: IDBFactory = indexedDB, name: string = DATABASE): LineBackend => {
  let opened: Promise<IDBDatabase> | null = null;
  const open = (): Promise<IDBDatabase> => {
    if (!opened) {
      opened = new Promise<IDBDatabase>((resolve, reject) => {
        const request = factory.open(name, VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(INDEX)) db.createObjectStore(INDEX, { keyPath: 'key' });
          if (!db.objectStoreNames.contains(LINES)) db.createObjectStore(LINES, { keyPath: 'key' });
        };
        request.onsuccess = () => {
          const db = request.result;
          // Another window upgrading the database must not be held up by this one.
          db.onversionchange = () => { db.close(); opened = null; };
          resolve(db);
        };
        request.onerror = () => reject(request.error || new Error('The browser would not open its voice memory.'));
        request.onblocked = () => reject(new Error('The voice memory is in use by another window.'));
      });
      opened.catch(() => { opened = null; });
    }
    return opened;
  };

  /** Runs the work in one transaction and answers when the browser has committed it. */
  const transact = async <T>(mode: IDBTransactionMode, work: (index: IDBObjectStore, lines: IDBObjectStore) => Promise<T> | T): Promise<T> => {
    const db = await open();
    const transaction = db.transaction([INDEX, LINES], mode);
    const done = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error('The browser database refused the change.'));
      transaction.onabort = () => reject(transaction.error || new Error('The browser database stopped the change (it may be full).'));
    });
    const result = await work(transaction.objectStore(INDEX), transaction.objectStore(LINES));
    await done;
    return result;
  };

  return {
    list: () => transact('readonly', (index) => asRequest(index.getAll())).then((rows) => (rows as LineInfo[])),
    read: (key) => transact('readonly', async (_index, lines) => {
      const row = await asRequest(lines.get(key));
      if (!row) return undefined;
      const bytes = row.bytes instanceof ArrayBuffer ? new Uint8Array(row.bytes) : row.bytes;
      return { ...row, bytes } as StoredLine;
    }),
    write: (line) => transact('readwrite', (index, lines) => {
      lines.put(line);
      index.put({ key: line.key, size: line.bytes.byteLength, savedAt: line.savedAt, usedAt: line.usedAt } satisfies LineInfo);
    }),
    touch: (key, usedAt) => transact('readwrite', async (index) => {
      const row = await asRequest(index.get(key));
      if (row) index.put({ ...row, usedAt });
    }),
    remove: (keys) => transact('readwrite', (index, lines) => { for (const key of keys) { index.delete(key); lines.delete(key); } }),
    clear: () => transact('readwrite', (index, lines) => { index.clear(); lines.clear(); }),
  };
};
