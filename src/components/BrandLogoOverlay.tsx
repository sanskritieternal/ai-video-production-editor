import React from 'react';
import { BRAND_REFERENCE_HEIGHT, type BrandLogo } from '../services/brandKits';

/**
 * Draws a kit's logos over a video frame the way the export burns them in. The parent must be
 * a positioned box; the overlay finds the frame inside it from the frame's shape, so it also
 * lines up when the video is letterboxed inside the box.
 */
export const BrandLogoOverlay: React.FC<{ logos: BrandLogo[]; frameWidth: number; frameHeight: number }> = ({ logos, frameWidth, frameHeight }) => {
  if (!logos.length || !frameWidth || !frameHeight) return null;
  const ratio = frameWidth / frameHeight;
  return (
    <div className="brand-overlay" aria-hidden="true">
      <div className="brand-overlay__frame" style={{ width: `min(100cqw, calc(100cqh * ${ratio}))`, aspectRatio: `${frameWidth} / ${frameHeight}` }}>
        {logos.map((logo) => {
          const margin = `${(logo.marginPx / BRAND_REFERENCE_HEIGHT) * 100}cqh`;
          const style: React.CSSProperties = {
            width: `${logo.sizePercent}cqw`,
            opacity: logo.opacity,
            [logo.corner.startsWith('top') ? 'top' : 'bottom']: margin,
            [logo.corner.endsWith('left') ? 'left' : 'right']: margin,
          };
          return <img key={logo.corner} className="brand-overlay__logo" src={logo.url} alt="" style={style} draggable={false} />;
        })}
      </div>
    </div>
  );
};
