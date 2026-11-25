import React, { useRef, useState } from 'react';
import type { ReferenceItem, ShotPrompt } from '../types';
import { audioFlags, ageFlags, mergeQa, parseVisionAnswer, textFlags, unexpectedTextFlags, VISION_QUESTION, type ShotFlag } from '../services/shotChecks';
import { cardTextOf, usesAppTextCard } from '../services/textCard';
import { clipVersionsOf, relativeClipPath } from '../services/stripClipAudio';
import { confirmAction, notify } from '../services/appDialogs';

type Props = {
  shots: ShotPrompt[];
  references: ReferenceItem[];
  projectPath: string | null;
  setShotPrompts: React.Dispatch<React.SetStateAction<ShotPrompt[]>>;
};

/** Checks finished clips and frames and puts a flag with the reason on each shot that needs a look. */
export const QaPanel: React.FC<Props> = ({ shots, references, projectPath, setShotPrompts }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const cancelRef = useRef(false);

  const withClips = shots.filter((shot) => shot.videoUrl);
  const withFrames = shots.filter((shot) => shot.imageUrl);
  const flagged = shots.filter((shot) => shot.qa?.flags?.length);
  if (withClips.length === 0 && withFrames.length === 0) return null;

  const save = (shotNumber: number, flags: ShotFlag[], checked: Array<'audio' | 'text' | 'age'>) =>
    setShotPrompts((previous) => previous.map((shot) => (shot.shot === shotNumber ? { ...shot, qa: mergeQa(shot.qa, flags, checked, new Date().toISOString()) } : shot)));

  const checkSound = async () => {
    const bridge = window.electron?.media;
    if (!bridge || !projectPath) { notify('Checking sound needs the desktop app and a saved project.', { tone: 'warning' }); return; }
    cancelRef.current = false;
    let checked = 0;
    let failed = 0;
    for (let index = 0; index < withClips.length; index += 1) {
      if (cancelRef.current) break;
      const shot = withClips[index];
      setBusy(`Checking sound ${index + 1} of ${withClips.length}`);
      const relativePath = relativeClipPath(projectPath, shot.videoUrl, shot.shot, clipVersionsOf(shot));
      if (!relativePath) { failed += 1; continue; }
      const stats = await bridge.audioStats({ folderPath: projectPath, relativePath }).catch(() => ({ ok: false }) as { ok: boolean; hasAudio?: boolean; meanDb?: number | null; maxDb?: number | null });
      if (!stats.ok) { failed += 1; continue; }
      save(shot.shot, audioFlags({ hasAudio: Boolean(stats.hasAudio), meanDb: stats.meanDb ?? null, maxDb: stats.maxDb ?? null }, { hasNarration: Boolean(shot.voiceoverText?.trim()), audioRemoved: shot.audioRemoved }), ['audio']);
      checked += 1;
    }
    setBusy(null);
    notify(`Sound checked on ${checked} clip${checked === 1 ? '' : 's'}${failed ? `; ${failed} could not be read` : ''}.`, { tone: failed ? 'warning' : 'success' });
  };

  const checkFrames = async () => {
    const agreed = await confirmAction(
      `${withFrames.length} frame${withFrames.length === 1 ? '' : 's'} will be read by a vision model, one request each, to find extra or missing text and a character who looks the wrong age. Each request spends provider credits.`,
      { title: 'Check frames with a vision model?', confirmLabel: `Check ${withFrames.length}` },
    );
    if (!agreed) return;
    cancelRef.current = false;
    const { getBase64FromUrl } = await import('../utils/helpers');
    const { analyzeImage } = await import('../services/geminiService');
    let checked = 0;
    let lastError = '';
    for (let index = 0; index < withFrames.length; index += 1) {
      if (cancelRef.current) break;
      const shot = withFrames[index];
      setBusy(`Checking frame ${index + 1} of ${withFrames.length}`);
      try {
        const answer = parseVisionAnswer(await analyzeImage(VISION_QUESTION, await getBase64FromUrl(shot.imageUrl as string)));
        if (!answer) continue;
        const flags: ShotFlag[] = [];
        const card = usesAppTextCard(shot) || shot.textCardMode === 'model' ? cardTextOf(shot) : null;
        if (card && shot.textCardMode === 'model') flags.push(...textFlags(card.text, answer.text));
        else flags.push(...unexpectedTextFlags(answer.text));
        const character = (shot.characters || []).map((name) => references.find((ref) => ref.type === 'character' && ref.name.toLowerCase() === name.toLowerCase())).find((ref) => ref?.baseAge);
        if (character) flags.push(...ageFlags(character.baseAge, answer.personAge, character.name));
        save(shot.shot, flags, ['text', 'age']);
        checked += 1;
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        break;
      }
    }
    setBusy(null);
    notify(lastError ? `${checked} frame${checked === 1 ? '' : 's'} checked, then it stopped: ${lastError}` : `${checked} frame${checked === 1 ? '' : 's'} checked.`, { tone: lastError ? 'warning' : 'success' });
  };

  return (
    <div className="batch-controls" role="group" aria-label="Checks on frames and clips">
      <span className="batch-controls__status" role="status">
        {flagged.length ? `${flagged.length} shot${flagged.length === 1 ? '' : 's'} flagged` : 'No flags'}
      </span>
      {busy
        ? <button type="button" className="app-button app-secondary" onClick={() => { cancelRef.current = true; }}>{busy} · Stop</button>
        : (
          <>
            <button type="button" className="app-button app-secondary" disabled={withClips.length === 0} onClick={() => { void checkSound(); }} title="Free. Measures each clip's sound for loud peaks and unplanned sound.">Check sound ({withClips.length})</button>
            <button type="button" className="app-button app-secondary" disabled={withFrames.length === 0} onClick={() => { void checkFrames(); }} title="Uses credits. A vision model reads text and the apparent age in each frame.">Check frames ({withFrames.length})</button>
          </>
        )}
      {flagged.length > 0 && (
        <div className="batch-failed" role="list" aria-label="Flagged shots" style={{ flexBasis: '100%', maxHeight: 220, overflowY: 'auto' }}>
          {flagged.map((shot) => (
            <div key={shot.shot} className="batch-failed__row" role="listitem">
              <strong>Shot {shot.shot}</strong>
              <span>{(shot.qa?.flags || []).map((flag) => flag.message).join(' ')}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
