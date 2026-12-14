import React from 'react';
import type { ShotLimitNote as ShotLimitNoteData } from '../../services/shotLimitNote';

type Props = {
  note: ShotLimitNoteData | null;
  /** Where the note sits, for tests and the automation hooks. */
  id: string;
  className?: string;
};

/** What the chosen video model changes about a shot, in plain words; nothing at all when the model takes the shot as it is (APP-877). */
export const ShotLimitNote: React.FC<Props> = ({ note, id, className }) => {
  if (!note) return null;
  return (
    <p
      role="note"
      data-testid={`shot-limit-note-${id}`}
      data-automation-id={`filming.limit-note.${id}`}
      data-blocks={note.blocks ? 'true' : 'false'}
      className={`${className || ''} text-[11px] ${note.blocks ? 'text-danger' : 'text-warn'}`.trim()}
    >
      {note.lines.join(' ')}
    </p>
  );
};
