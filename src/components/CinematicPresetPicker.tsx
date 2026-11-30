import React from 'react';
import { CINEMATIC_PRESETS, GENRE_STARTERS, GENRE_STARTER_GROUPS, findCinematicPreset, matchGenreIds } from '../data/cinematicPresets';
import { applyCinematicPreset, type CinematicShotFields } from '../services/cinematicPresetApply';

type Props = {
  shot: CinematicShotFields;
  /** Fields to merge into the shot. The caller also clears its continuity refinements, as the movement dropdown does. */
  onApply: (patch: ReturnType<typeof applyCinematicPreset>) => void;
  /** The project genre text (World > genre). Matching starters are listed first and marked. */
  genre?: string;
};

/** One select that sets shot type, movement and lens together. It shows no value, so the same preset can be chosen again. */
const CinematicPresetPicker: React.FC<Props> = ({ shot, onApply, genre }) => {
  const matched = matchGenreIds(genre);
  const ordered = [...GENRE_STARTER_GROUPS].sort((a, b) => Number(matched.includes(b.genreId)) - Number(matched.includes(a.genreId)));
  const groupNames = [...new Set(CINEMATIC_PRESETS.map((preset) => preset.group))];
  const starterGroups = ordered.map((group) => (
    <optgroup key={group.genreId} label={`Starters for ${group.label}${matched.includes(group.genreId) ? ' (matches your genre)' : ''}`}>
      {GENRE_STARTERS.filter((starter) => starter.genreId === group.genreId).map((starter) => (
        <option key={starter.id} value={starter.id} title={starter.note}>{starter.label}</option>
      ))}
    </optgroup>
  ));
  return (
    <div className="space-y-1">
      <label className="text-[10px] uppercase tracking-wider text-fg-subtle block">Cinematic preset</label>
      <select
        aria-label="Cinematic preset"
        value=""
        onChange={(e) => {
          const preset = findCinematicPreset(e.target.value);
          if (preset) onApply(applyCinematicPreset(shot, preset));
        }}
        className="w-full bg-panel text-fg text-xs p-2 rounded border border-line focus:border-accent"
      >
        <option value="">Choose shot type, movement and lens together...</option>
        {matched.length > 0 && starterGroups.slice(0, matched.length)}
        {groupNames.map((groupName) => (
          <optgroup key={groupName} label={`Cinematic: ${groupName}`}>
            {CINEMATIC_PRESETS.filter((preset) => preset.group === groupName).map((preset) => (
              <option key={preset.id} value={preset.id} title={preset.note}>{preset.label}</option>
            ))}
          </optgroup>
        ))}
        {starterGroups.slice(matched.length)}
      </select>
    </div>
  );
};

export default CinematicPresetPicker;
