// The colour of the page being shown (Vivid style, option B): the hue of its kind of work, found from the page id and the group it sits in.
import { hueOfPage, type Hue } from './pageHues';
import { WORKSPACE_NAV_GROUPS } from './workspaceNav';

/** The hue of a page: its own colour from pageHues, else the colour of its sidebar group, else violet. */
export const hueOfWorkspace = (workspaceId: string): Hue => {
  const group = WORKSPACE_NAV_GROUPS.find((entry) => entry.items.some((item) => String(item.id) === workspaceId));
  return hueOfPage(workspaceId, group?.id);
};
