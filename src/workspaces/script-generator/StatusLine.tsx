import React from 'react';
import { describePipelineTextSelection, getPipelineTextAvailability } from '../../services/pipelineTextService';
import { statusLineText, statusSegments } from '../../scriptgen/statusLine.ts';
import type { Library } from './useLibrary';

/**
 * APP-245, mockup 00: the line at the foot of the four Script Generator pages. What the Library holds, where the runs stand, and who answers
 * the AI steps. It is read from the Library the page already loaded, so it changes the moment something is saved.
 */
export const StatusLine: React.FC<{ library: Library }> = ({ library }) => {
  if (!library.loaded) return <ul className="sg-status" aria-label="Script Generator status"><li>Reading the Library…</li></ul>;
  if (library.error) return <ul className="sg-status" aria-label="Script Generator status"><li className="sg-status__warn">The Library could not be read: {library.error}</li></ul>;
  const availability = getPipelineTextAvailability();
  const segments = statusSegments({
    niches: library.niches.length,
    structures: library.structures.length,
    styles: library.styles.length,
    music: library.music.length,
    extras: library.extras.length,
    runs: library.runs,
    settings: library.settings,
    model: { description: describePipelineTextSelection(), available: availability.available, reason: availability.reason },
  });
  return (
    <ul className="sg-status" aria-label="Script Generator status" title={statusLineText(segments)} data-testid="sg-status">
      {segments.map((segment) => (
        <li key={segment.key} data-segment={segment.key} className={segment.warn ? 'sg-status__warn' : undefined}>
          <span className="sg-status__label">{segment.label}</span>{' '}{segment.text}
        </li>
      ))}
    </ul>
  );
};

export default StatusLine;
