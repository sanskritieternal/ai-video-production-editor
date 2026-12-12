import { useEffect } from 'react';
import { APP_VERSION } from '../config/appVersion';
import { confirmAction } from '../services/appDialogs';
import { guideSyncAvailable, markPrompted, readPromptedVersion, refreshGuideSync, runGuideSyncNow, shouldPromptSync } from '../services/guideSync';

/**
 * Development builds only. On the first launch of each new version, when the generated guide pages no longer match the
 * source, ask once: "Run guide sync now" or "Later". Later leaves the badge on the Guide's Reference group until a sync
 * succeeds. An installed app never shows this: it has no source to scan and gets current documents from the release build.
 * Mounted once at the app root. See docs/GUIDE_SYNC.md.
 */
const GuideSyncPrompt = () => {
  useEffect(() => {
    if (!guideSyncAvailable()) return undefined;
    let cancelled = false;
    void (async () => {
      const { stale } = await refreshGuideSync();
      if (cancelled || !shouldPromptSync(APP_VERSION, readPromptedVersion(), stale)) return;
      markPrompted(APP_VERSION);
      const yes = await confirmAction('The generated guide pages no longer match the app source. Run the guide sync now? Choose Later to keep working; a badge stays on the Guide until a sync succeeds.', {
        title: 'Guide sync',
        confirmLabel: 'Run guide sync now',
        cancelLabel: 'Later',
      });
      if (yes) await runGuideSyncNow();
    })();
    return () => { cancelled = true; };
  }, []);
  return null;
};

export default GuideSyncPrompt;
