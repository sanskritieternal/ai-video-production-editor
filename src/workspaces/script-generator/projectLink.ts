import type { ProjectPackageState } from '../../services/projectPackage';

/** The open project as the Script Generator sees it: its name, the parts a package import changes, and a way to write them back. */
export type ProjectLink = {
  name: string;
  state: ProjectPackageState;
  apply: (next: ProjectPackageState) => void;
};
