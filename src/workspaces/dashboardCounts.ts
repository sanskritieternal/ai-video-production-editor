// How many recent projects the Dashboard lists and how it words the count.
// The tile counts every recent project; the list leaves out the open project (it sits under "Continue working on")
// and stops after a few cards. The heading says "6 of 8" when the list is shorter than the tile, so the two numbers agree.

export const RECENT_PROJECT_LIMIT = 6;

export type RecentProjectsView<T> = {
    /** Every recent project, the open one included (the tile). */
    total: number;
    /** The cards the list shows. */
    shown: T[];
    /** The heading count: "6" when the list shows everything, "6 of 8" when it does not. */
    countLabel: string;
};

export const recentProjectsView = <T extends { path: string }>(
    projects: readonly T[],
    openPath: string | null,
    limit: number = RECENT_PROJECT_LIMIT,
): RecentProjectsView<T> => {
    const shown = projects.filter((project) => project.path !== openPath).slice(0, limit);
    const total = projects.length;
    return { total, shown, countLabel: shown.length === total ? String(total) : `${shown.length} of ${total}` };
};
