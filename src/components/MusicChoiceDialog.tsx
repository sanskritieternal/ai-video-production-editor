import React, { useEffect, useState } from 'react';
import { answerMusicChoices, getMusicChoiceQuestions, subscribeMusicChoices, type MusicChoice, type MusicChoices, type MusicChoiceQuestion } from '../services/musicChoice';
import { useDialogFocus } from '../hooks/useDialogFocus';

/**
 * One question before the soundtrack is built: the clips below may already have the video model's music. For each shot,
 * keep it (the shot's music cue is skipped) or replace it (the clip's sound is removed and the cue is made). Mounted once at the app root.
 */
const MusicChoiceDialog: React.FC = () => {
  const [questions, setQuestions] = useState<MusicChoiceQuestion[]>(getMusicChoiceQuestions());
  const [picked, setPicked] = useState<MusicChoices>({});
  useEffect(() => subscribeMusicChoices(setQuestions), []);
  const current = questions[0] || null;
  const currentId = current?.id || null;
  useEffect(() => {
    // Every shot starts on "keep": nothing is removed unless the person says so.
    setPicked(current ? Object.fromEntries(current.rows.map((row) => [row.shot, 'keep' as MusicChoice])) : {});
  }, [currentId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!currentId) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); answerMusicChoices(currentId, null); }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [currentId]);
  const dialogRef = React.useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, currentId !== null);
  if (!current) return null;
  const setAll = (value: MusicChoice) => setPicked(Object.fromEntries(current.rows.map((row) => [row.shot, value])));
  const replaced = current.rows.filter((row) => picked[row.shot] === 'replace').length;
  return (
    <div className="app-confirm__backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) answerMusicChoices(current.id, null); }}>
      <div ref={dialogRef} className="app-confirm" role="dialog" aria-modal="true" aria-labelledby="music-choice-title" data-automation-id="music.choice.dialog" style={{ maxWidth: 560 }}>
        <h2 id="music-choice-title" className="app-confirm__title">These clips may already have music</h2>
        <p className="app-confirm__message">
          {current.rows.length === 1 ? 'This clip was filmed before the video model was asked for no music, so it may have its own.' : 'These clips were filmed before the video model was asked for no music, so they may have their own.'}
          {' '}Keep it and skip the cue (one setting covers the music and the sound effects, so that shot's sound-effect cue is skipped too), or replace it: the clip's sound is removed (the original is kept next to it) and the cues are made.
        </p>
        <div className="mt-2 flex gap-2 text-xs">
          <button type="button" className="app-button app-secondary" onClick={() => setAll('keep')}>Keep all</button>
          <button type="button" className="app-button app-secondary" onClick={() => setAll('replace')}>Replace all</button>
        </div>
        <ul className="mt-2 max-h-64 overflow-y-auto text-xs" style={{ listStyle: 'none', padding: 0 }}>
          {current.rows.map((row) => (
            <li key={row.shot} className="flex items-center gap-2 py-1 border-b border-line">
              <span className="w-14 shrink-0 font-medium text-fg">Shot {row.shot}</span>
              <span className="flex-1 truncate text-fg-subtle" title={row.cue}>{row.cue}</span>
              <select
                aria-label={`Shot ${row.shot}: keep the model's music or replace it`}
                data-automation-id={`music.choice.shot.${row.shot}`}
                className="bg-panel text-fg text-xs p-1.5 rounded border border-line-strong"
                value={picked[row.shot] || 'keep'}
                onChange={(event) => setPicked((previous) => ({ ...previous, [row.shot]: event.target.value as MusicChoice }))}
              >
                <option value="keep">Keep the model's music</option>
                <option value="replace">Replace with my cue</option>
              </select>
            </li>
          ))}
        </ul>
        {questions.length > 1 && <p className="app-confirm__queue">{questions.length - 1} more question{questions.length === 2 ? '' : 's'} after this one.</p>}
        <div className="app-confirm__actions">
          <button type="button" className="app-button app-secondary" onClick={() => answerMusicChoices(current.id, null)}>Cancel</button>
          <button type="button" className="app-button app-primary" data-automation-id="music.choice.continue" onClick={() => answerMusicChoices(current.id, picked)}>
            {replaced > 0 ? `Continue, replace ${replaced}` : 'Continue, keep all'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default MusicChoiceDialog;
