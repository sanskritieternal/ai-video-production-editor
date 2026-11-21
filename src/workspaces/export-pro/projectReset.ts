/**
 * The Export page keeps its settings between sessions, but the range and the file name belong to one project:
 * a custom 0-25 s range or "my-other-film" must not follow you into a different project, where a full export
 * would silently be 25 s long. Pure; the page calls it when the open project changes.
 */
import type { ExportPageState } from './exportState.ts';

/** A file name that is safe on every system, taken from the project's name. */
export const safeExportName = (projectName: string | null | undefined): string => {
    const cleaned = String(projectName || '').replace(/[\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '');
    return cleaned || 'sequence-01';
};

/** Range back to the whole sequence, the folder back to the project's own, and the file name from the project. */
export const resetForProject = (state: ExportPageState, projectName: string | null | undefined): ExportPageState => ({
    ...state,
    settings: {
        ...state.settings,
        filename: safeExportName(projectName),
        outputDirectory: null,
        range: { mode: 'full', inPoint: null, outPoint: null },
    },
});

/** True when the open project is not the one the saved settings were last used with. */
export const projectChanged = (lastProject: string | null | undefined, current: string | null | undefined): boolean =>
    Boolean(current) && lastProject !== current;
