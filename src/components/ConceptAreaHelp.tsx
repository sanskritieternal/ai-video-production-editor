import React from 'react';
import { CONCEPT_AREA_HELP, type ConceptAreaId } from '../data/conceptAreaHelp';

/** One line under a Concept area's heading, with the detail behind "What goes here?". */
export const ConceptAreaHelp: React.FC<{ area: ConceptAreaId }> = ({ area }) => {
  const help = CONCEPT_AREA_HELP[area];
  return (
    <details className="concept-help">
      <summary className="concept-help__summary">
        <span>{help.summary}</span>
        <span className="concept-help__toggle">What goes here?</span>
      </summary>
      <div className="concept-help__body">
        <div>
          <h4>What to add</h4>
          <ul>{help.add.map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
        <div>
          <h4>How the editor uses it</h4>
          <ul>{help.used.map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
        <p className="concept-help__skip"><strong>When to skip it:</strong> {help.skip}</p>
      </div>
    </details>
  );
};
