import React from 'react';
import type { FilmLookSettings } from '../services/filmLook';
import { standaloneFilmLookNote } from '../services/standaloneFilmLook';

type Props = {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  /** The open project's film look (storyBible.filmLook), if any. */
  filmLook: FilmLookSettings | undefined;
  /** True when a project is open. */
  hasProject: boolean;
};

/** "Use the open project's film look" on the standalone Make Image and Make Video pages (APP-206, part C). Off by default. */
export const ProjectFilmLookSwitch: React.FC<Props> = ({ enabled, onChange, filmLook, hasProject }) => (
  <div className="space-y-1">
    <label className="flex items-center gap-2 text-xs font-semibold text-fg">
      <input type="checkbox" checked={enabled} onChange={(event) => onChange(event.target.checked)} />
      Use the open project&apos;s film look
    </label>
    <p className="text-xs text-fg-muted" role="status">{standaloneFilmLookNote(enabled, filmLook, hasProject)}</p>
  </div>
);

export default ProjectFilmLookSwitch;
