// Step 7, where the package goes: into the project that is open now, or into a new empty project made for it. Which choices are
// offered, which one starts selected, and whether the new project's name and folder are good enough. Plain functions only (they
// run under node's test runner).

export type ImportTargetId = 'update' | 'new';

export type TargetChoice = { id: ImportTargetId; label: string; available: boolean; /** Why it cannot be chosen, when it cannot. */ reason: string };

export type TargetOptions = { choices: TargetChoice[]; /** The choice that starts selected; null when neither can be used. */ selected: ImportTargetId | null };

export const NEW_PROJECT_NEEDS_DESKTOP = 'Creating a project needs the desktop app, which picks the folder and saves it.';
export const NO_OPEN_PROJECT = 'No project is open.';

/** `desktop` is true when the app can pick a folder and create a project there. `hasOpenProject` is true when a project is open now. */
export const targetOptions = (input: { hasOpenProject: boolean; desktop: boolean }): TargetOptions => {
  const choices: TargetChoice[] = [
    { id: 'update', label: 'Update the open project', available: input.hasOpenProject, reason: input.hasOpenProject ? '' : NO_OPEN_PROJECT },
    { id: 'new', label: 'Create a new project from this package', available: input.desktop, reason: input.desktop ? '' : NEW_PROJECT_NEEDS_DESKTOP },
  ];
  // Today's behaviour stays the default; the new project is the starting choice only when there is nothing to update.
  const selected = choices.find((choice) => choice.id === 'update' && choice.available) ?? choices.find((choice) => choice.available) ?? null;
  return { choices, selected: selected ? selected.id : null };
};

/** Keeps a choice that is still available; otherwise falls back to the default. */
export const resolveTarget = (wanted: ImportTargetId | null, options: TargetOptions): ImportTargetId | null =>
  options.choices.some((choice) => choice.id === wanted && choice.available) ? wanted : options.selected;

export const MAX_PROJECT_NAME = 120;

/** The name a new project starts with: the package title, else the run's topic, else a plain default. */
export const defaultProjectName = (packageTitle: string | undefined, topic: string | undefined): string => {
  const pick = (packageTitle ?? '').trim() || (topic ?? '').trim() || 'Untitled Project';
  return pick.length > MAX_PROJECT_NAME ? pick.slice(0, MAX_PROJECT_NAME).trim() : pick;
};

export type NewProjectCheck = { ok: boolean; name: string; nameError: string; folderError: string };

/** A new project needs a name (not blank, not absurdly long) and a folder the user picked. */
export const checkNewProject = (nameInput: string, folder: string | null | undefined): NewProjectCheck => {
  const name = nameInput.trim();
  const nameError = !name ? 'Enter a name for the new project.' : name.length > MAX_PROJECT_NAME ? `Keep the name under ${MAX_PROJECT_NAME} characters.` : '';
  const folderError = (folder ?? '').trim() ? '' : 'Choose the folder for the new project.';
  return { ok: !nameError && !folderError, name, nameError, folderError };
};
