import React, { useEffect } from 'react';
import { findBrandKit } from '../services/brandKits';
import { loadBrandKits, useBrandKits } from '../services/brandKitStore';
import { BrandLogoOverlay } from './BrandLogoOverlay';
import { TagIcon } from './icons';

/**
 * Concept → Brand Kit: the project picks which channel's kit is stamped on its finished video.
 * Kits are made on the Brand Kit page; this panel only chooses one and shows where its logos sit.
 */
export const ConceptBrandKitPanel: React.FC<{
  kitId: string | null;
  onChange: (kitId: string | null) => void;
  onOpenBrandKits?: () => void;
  /** A storyboard frame to preview the logos on, when the project has one. */
  sampleImageUrl?: string | null;
  frameWidth: number;
  frameHeight: number;
}> = ({ kitId, onChange, onOpenBrandKits, sampleImageUrl, frameWidth, frameHeight }) => {
  const { kits, loaded, available } = useBrandKits();
  useEffect(() => { void loadBrandKits(); }, []);
  const kit = findBrandKit(kits, kitId);
  const missing = Boolean(kitId) && loaded && !kit;

  return (
    <div className="concept-brand-kit">
      <div className="flex items-center gap-2 mb-2">
        <div className="p-2 bg-accent-fill/20 rounded-lg"><TagIcon className="w-6 h-6 text-accent" /></div>
        <h3 className="text-xl font-bold text-fg">Brand Kit</h3>
      </div>
      <p className="concept-brand-kit__lead">
        The channel logos stamped on the finished video, and the opening and closing clips joined to it. The logos are laid over the film when it is exported and are never sent to the image or video model, so they stay exact.
        Things that appear inside the shots, such as a product or a pack, belong in Products.
      </p>

      {!available ? (
        <p className="concept-brand-kit__note">Brand kits are available in the desktop app only.</p>
      ) : (
        <div className="concept-brand-kit__body">
          <div className="concept-brand-kit__choose">
            <label className="concept-brand-kit__field">
              <span>Kit for this project</span>
              <select className="app-select" value={kit ? kit.id : ''} onChange={(event) => onChange(event.target.value || null)} aria-label="Brand kit for this project">
                <option value="">No brand kit</option>
                {kits.map((entry) => <option key={entry.id} value={entry.id}>{entry.name} ({entry.logos.length} {entry.logos.length === 1 ? 'logo' : 'logos'})</option>)}
              </select>
            </label>
            {missing && <p className="concept-brand-kit__note" role="alert">The kit this project used was deleted. Choose another one, or leave it at "No brand kit".</p>}
            {loaded && kits.length === 0 && <p className="concept-brand-kit__note">No kits yet. Make one for your channel on the Brand Kit page.</p>}
            {kit && kit.logos.length === 0 && !kit.intro && !kit.outro && <p className="concept-brand-kit__note">This kit is empty, so the video is exported unchanged.</p>}
            {kit && (kit.intro || kit.outro) && <p className="concept-brand-kit__note">On export: {[kit.intro && `"${kit.intro.name}" is joined before the film`, kit.outro && `"${kit.outro.name}" after it`].filter(Boolean).join(', and ')}.</p>}
            {onOpenBrandKits && <button type="button" className="app-button app-secondary" onClick={onOpenBrandKits}>{kits.length ? 'Edit brand kits' : 'Make a brand kit'}</button>}
          </div>
          <div className="concept-brand-kit__preview">
            <div className="concept-brand-kit__frame" style={{ aspectRatio: `${frameWidth} / ${frameHeight}`, ...(frameHeight > frameWidth ? { width: 'min(100%, 18rem)' } : {}) }}>
              {sampleImageUrl ? <img className="concept-brand-kit__sample" src={sampleImageUrl} alt="" /> : <span className="concept-brand-kit__placeholder">Your video</span>}
              {kit && <BrandLogoOverlay logos={kit.logos} frameWidth={frameWidth} frameHeight={frameHeight} />}
            </div>
            <p className="concept-brand-kit__note">{kit ? `Preview of "${kit.name}" on ${sampleImageUrl ? 'a frame from this project' : 'an empty frame'}.` : 'No brand kit: the video is exported without logos.'}</p>
          </div>
        </div>
      )}
    </div>
  );
};
