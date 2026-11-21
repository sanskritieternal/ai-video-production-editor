/**
 * Remembers which embedded (data URL) images the last successful save wrote, and where.
 *
 * A frame or reference generated in this session stays in the app as a data URL until the
 * project is reloaded. Every save used to decode each of them again and send the bytes to the
 * main process, so a save's cost grew with everything generated since the project was opened
 * (sixty new frames added more than a gigabyte to one autosave). With the ledger a save decodes
 * an embedded image once; later saves only repeat its path.
 *
 * Only the most recent save of one folder is remembered: the editor has one project open at a
 * time, and keeping older entries would keep their megabyte-sized strings alive.
 */
export type EmbeddedAssetLedger = {
  /** True when the last successful save wrote exactly this data URL to this path. */
  isWritten: (relativePath: string, url: string) => boolean;
  /** Record that this save stores `url` at `relativePath`. */
  note: (relativePath: string, url: string) => void;
  /** Call once the save has succeeded; a failed save must leave the previous record in place. */
  commit: () => void;
};

const lastSave: { folderKey: string | null; written: Map<string, string> } = { folderKey: null, written: new Map() };

const toFolderKey = (folderPath: string) => folderPath.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

export const openEmbeddedAssetLedger = (folderPath: string): EmbeddedAssetLedger => {
  const folderKey = toFolderKey(folderPath);
  const previous = lastSave.folderKey === folderKey ? lastSave.written : null;
  const seen = new Map<string, string>();
  return {
    isWritten: (relativePath, url) => previous?.get(relativePath) === url,
    note: (relativePath, url) => { seen.set(relativePath, url); },
    commit: () => {
      lastSave.folderKey = folderKey;
      lastSave.written = seen;
    },
  };
};

/** Forget everything, e.g. when the project folder's files may have changed underneath the app. */
export const resetEmbeddedAssetLedger = () => {
  lastSave.folderKey = null;
  lastSave.written = new Map();
};
