import React from 'react';

/**
 * A small frame with a play mark and a tag corner: the sidebar icon for Promo Templates.
 * Written with createElement, not JSX, so the registry (which node's test runner loads) can import it.
 */
export const PromoIcon = ({ className }: { className?: string }) => React.createElement(
  'svg',
  { className, viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
  React.createElement('rect', { x: 3, y: 4, width: 18, height: 16, rx: 2.5 }),
  React.createElement('path', { d: 'M10 9.5v5l4.5-2.5z' }),
  React.createElement('path', { d: 'M3 8.5h18' }),
)
