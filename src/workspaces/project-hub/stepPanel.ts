// The steps of the Project work step panel (plan 96, stage 4). Pure data, no pictures, so node can test it.
// Nine steps come from the phase list in phases.ts (Setup first, plan 100); Export is step 10 and opens the Export page (it is not a hub phase).
// Director, Scene Wall and Team are tools, not steps: they never get a number.

export const EXPORT_STEP_ID = 'export' as const;

export type StepPanelStep = {
    id: string;
    label: string;
    /** 1-based number shown in the panel. */
    number: number;
    /** `phase` steps open inside the hub; `export` opens the Export page. */
    kind: 'phase' | 'export';
    done: boolean;
};

export type StepPanelInput = {
    /** The hub phases in order (already filtered to steps). */
    phases: ReadonlyArray<{ id: string; label: string }>;
    /** Content-based done marks of the phases. */
    phaseDone: Readonly<Record<string, boolean | undefined>>;
    /** `projectProgress.delivery.state` (src/services/projectProgress.ts). */
    deliveryState?: string;
    /** False in team mode or when the hub cannot open another page: Export is then left out. */
    canOpenExport: boolean;
};

/**
 * The title at the top of the step panel. It follows the top bar: the project name first, then the story title, and the
 * folder name only when there is no name at all (APP-863: a custom folder such as "proj" must not replace the name).
 */
export const projectPanelTitle = (projectName: string | null | undefined, storyTitle: string | null | undefined, projectPath: string | null | undefined): string => {
    const folder = projectPath?.split(/[\\/]/).filter(Boolean).pop();
    return (projectName?.trim() || storyTitle?.trim() || folder?.trim() || 'Untitled Project');
};

export const buildStepPanelSteps =({ phases, phaseDone, deliveryState, canOpenExport }: StepPanelInput): StepPanelStep[] => {
    const steps: StepPanelStep[] = phases.map((phase, index) => ({
        id: phase.id,
        label: phase.label,
        number: index + 1,
        kind: 'phase',
        done: Boolean(phaseDone[phase.id]),
    }));
    if (canOpenExport) {
        steps.push({ id: EXPORT_STEP_ID, label: 'Export', number: steps.length + 1, kind: 'export', done: deliveryState === 'complete' });
    }
    return steps;
};
