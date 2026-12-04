import React, { useMemo, useState } from 'react';
import type { ReferenceItem, ShotPrompt } from '../types';
import { buildCoverageReview } from '../services/coverageReviewReport';

/** The Director's coverage review, the camera direction notes and the conflicts of each shot, for the whole storyboard. Nothing is sent or changed. */
const CoverageReviewPanel: React.FC<{ script: string; shots: ShotPrompt[]; references: ReferenceItem[]; format?: string }> = ({ script, shots, references, format }) => {
  const [open, setOpen] = useState(false);
  const report = useMemo(() => (open ? buildCoverageReview(script, shots, references, format) : null), [open, script, shots, references, format]);
  return (
    <div className="rounded border border-line bg-panel/40 p-2 text-xs" data-automation-id="coverage.review">
      <button type="button" className="app-button app-secondary text-xs" onClick={() => setOpen((value) => !value)} data-automation-id="coverage.review.toggle">
        {open ? 'Hide coverage review' : 'Review coverage'}
      </button>
      {report ? (
        report.total === 0 ? (
          <p className="mt-2 text-success" data-automation-id="coverage.review.clean">Nothing to flag: every scene has coverage, no camera notes, no conflicting choices.</p>
        ) : (
          <div className="mt-2 space-y-3" data-automation-id="coverage.review.report">
            {report.scenes.map((scene) => (
              <div key={scene.sceneNumber}>
                <div className="font-medium text-fg">Scene {scene.sceneNumber}{scene.slugline ? `: ${scene.slugline}` : ''} <span className="text-fg-subtle">({scene.shotCount} shots, about {scene.targetShots} expected)</span></div>
                <ul className="list-disc pl-5 text-fg-muted">{scene.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>
              </div>
            ))}
            {report.orphanShots.length > 0 ? <p className="text-fg-muted">Shots that belong to no scene: {report.orphanShots.join(', ')}.</p> : null}
            {report.cameraNotes.length > 0 ? (
              <div><div className="font-medium text-fg">Camera direction</div><ul className="list-disc pl-5 text-fg-muted">{report.cameraNotes.map((note) => <li key={note}>{note}</li>)}</ul></div>
            ) : null}
            {report.shotConflicts.length > 0 ? (
              <div><div className="font-medium text-fg">Choices that work against each other</div>
                <ul className="list-disc pl-5 text-fg-muted">{report.shotConflicts.map((conflict, index) => <li key={`${conflict.shot}-${index}`}><strong>Shot {conflict.shot} ({conflict.severity}):</strong> {conflict.message}</li>)}</ul>
              </div>
            ) : null}
          </div>
        )
      ) : null}
    </div>
  );
};

export default CoverageReviewPanel;
