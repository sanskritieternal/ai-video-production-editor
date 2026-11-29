import React from 'react';

/**
 * A small phone-shaped frame with a play mark: the sidebar icon for Reel Maker.
 * Written with createElement, not JSX, so the registry (which node's test runner loads) can import it.
 */
export const ReelIcon = ({ className }: { className?: string }) => React.createElement(
  'svg',
  { className, viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
  React.createElement('rect', { x: 6, y: 2.5, width: 12, height: 19, rx: 2.5 }),
  React.createElement('path', { d: 'M10.5 9.5v5l4-2.5z' }),
);
