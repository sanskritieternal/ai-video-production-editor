import React from 'react';
import { buildBeatSegments, reversalPositionPercent, type BeatId } from './microdramaBeats';
import './calmPages.css';

/** A bar of the three screenplay beats; each segment shows whether its checklist item passes and jumps to its text box. */
export const BeatBar: React.FC<{ pass: { hook: boolean; escalation: boolean; freeze: boolean }; onPick?: (id: BeatId) => void }> = ({ pass, onPick }) => (
  <div className="ws-beat" role="group" aria-label="Screenplay beats, 90 seconds">
    <div className="ws-beat__track">
      {buildBeatSegments(pass).map((segment) => (
        <button
          key={segment.id}
          type="button"
          className={`ws-beat__seg${segment.done ? ' ws-beat__seg--done' : ''}`}
          style={{ width: `${segment.widthPercent}%` }}
          onClick={() => onPick?.(segment.id)}
          aria-label={`${segment.label}, ${segment.from} to ${segment.to} seconds, ${segment.done ? 'ready' : 'needs work'}`}
        >
          <span className="ws-beat__name">{segment.label}</span>
          <span className="ws-beat__time">{segment.from}–{segment.to}s</span>
        </button>
      ))}
      <span className="ws-beat__mark" style={{ left: `${reversalPositionPercent()}%` }} title="The reversal belongs at 40 seconds">40s</span>
    </div>
  </div>
);

/** A 9:16 phone frame with the shot's text, to judge the vertical framing. It draws nothing the shot does not already say. */
export const PhonePreview: React.FC<{ character: string; action: string; subgenre: string; engine: string; lens: string }> = ({ character, action, subgenre, engine, lens }) => (
  <figure className="ws-phone" aria-label="Phone preview, 9:16">
    <div className="ws-phone__screen">
      <div className="ws-phone__safe">
        <span className="ws-phone__tag">{subgenre}</span>
        <span className="ws-phone__who">{character || 'Lead character'}</span>
        <span className="ws-phone__action">{action || 'Describe the shot action.'}</span>
      </div>
      <span className="ws-phone__foot">{engine} · {lens}</span>
    </div>
    <figcaption className="ws-note">9:16 frame. The inner box is the safe area for captions and the phone's buttons.</figcaption>
  </figure>
);
