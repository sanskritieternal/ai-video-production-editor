import React from 'react';
import { cueAfterPicking, musicStyleOfCue } from '../scriptgen/music';
import { useLibraryMusic } from '../services/libraryMusic';

/** The music cue of a shot: a list of the Library's music styles ("Write my own" keeps the text) above the text, which is still free to edit. */
export const MusicCueField: React.FC<{ value: string; onChange: (value: string) => void }> = ({ value, onChange }) => {
  const styles = useLibraryMusic();
  return (
    <div className="space-y-1">
      {styles.length > 0 && (
        <select
          aria-label="Music style"
          value={musicStyleOfCue(styles, value) ?? ''}
          onChange={(event) => onChange(cueAfterPicking(styles, event.target.value, value))}
          className="w-full bg-panel text-fg text-xs p-2 rounded border border-line-strong focus:border-accent"
        >
          <option value="">Write my own</option>
          {styles.map((style) => <option key={style.id} value={style.id}>{style.name}</option>)}
        </select>
      )}
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="e.g. Calm acoustic strings, slow tempo; 16 s"
        rows={1}
        className="w-full bg-panel text-fg text-xs p-2 rounded border border-line-strong focus:border-accent"
      />
    </div>
  );
};

export default MusicCueField;
