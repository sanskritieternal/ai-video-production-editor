/**
 * Saving interchange files (FCPXML, EDL, OTIO, Nuke, ...).
 *
 * With a saved project folder the file is written to <project>/exports/interchange/ through the project
 * file bridge, so hand-off files sit next to the project and are easy to find. Without a folder (browser,
 * or a project that was never saved) the caller's save-as fallback runs instead (a browser download).
 */

export const INTERCHANGE_FOLDER = 'exports/interchange';

export type InterchangeWriteBridge = {
    writeProjectFile?: (payload: { folderPath: string; relativePath: string; data: string; encoding?: 'utf8' | 'base64' }) => Promise<unknown>;
};

export type InterchangeSaveResult = {
    /** Full path for a project write; the plain file name for a download. */
    outputPath: string;
    location: 'project' | 'download';
};

/** Keeps only the file name part: no folders, no characters Windows refuses. */
export const interchangeFileName = (fileName: string): string => {
    const base = String(fileName || '').split(/[\\/]/).pop() ?? '';
    const cleaned = base.replace(/[<>:"|?*\u0000-\u001f]/g, '_').replace(/^\.+/, '').trim();
    return cleaned || 'interchange.txt';
};

/** Joins the folder and the relative path with the folder's own separator, so the UI shows a path the user recognises. */
export const displayProjectPath = (folderPath: string, relativePath: string): string => {
    const sep = folderPath.includes('\\') && !folderPath.includes('/') ? '\\' : '/';
    const trimmed = folderPath.replace(/[\\/]+$/, '');
    return `${trimmed}${sep}${relativePath.split('/').join(sep)}`;
};

export const saveInterchangeFile = async (opts: {
    folderPath?: string | null;
    fileName: string;
    text: string;
    mimeType: string;
    bridge?: InterchangeWriteBridge | null;
    /** Save-as fallback when there is no project folder; the browser download in the app. */
    saveAs: (fileName: string, text: string, mimeType: string) => void;
}): Promise<InterchangeSaveResult> => {
    const fileName = interchangeFileName(opts.fileName);
    const write = opts.bridge?.writeProjectFile;
    if (opts.folderPath && write) {
        const relativePath = `${INTERCHANGE_FOLDER}/${fileName}`;
        let result: unknown;
        try {
            result = await write({ folderPath: opts.folderPath, relativePath, data: opts.text, encoding: 'utf8' });
        } catch (error) {
            throw new Error(`Could not save ${fileName} in the project's ${INTERCHANGE_FOLDER} folder: ${error instanceof Error ? error.message : String(error)}`);
        }
        if (result && typeof result === 'object' && (result as { ok?: unknown }).ok === false) {
            throw new Error(`Could not save ${fileName} in the project's ${INTERCHANGE_FOLDER} folder.`);
        }
        return { outputPath: displayProjectPath(opts.folderPath, relativePath), location: 'project' };
    }
    opts.saveAs(fileName, opts.text, opts.mimeType);
    return { outputPath: fileName, location: 'download' };
};
