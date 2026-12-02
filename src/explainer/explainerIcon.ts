import React from 'react';

/**
 * A small board with a pen stroke across it: the sidebar icon for Explainer Videos.
 * Written with createElement, not JSX, so the registry (which node's test runner loads) can import it.
 */
export const ExplainerIcon = ({ className }: { className?: string }) => React.createElement(
  'svg',
  { className, viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
  React.createElement('rect', { x: 3, y: 4, width: 18, height: 13, rx: 2 }),
  React.createElement('path', { d: 'M7 13c1.5-3 3-3 4.5-1s3 1 4.5-3' }),
  React.createElement('path', { d: 'M9 21h6M12 17v4' }),
);
