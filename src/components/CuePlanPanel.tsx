import React, { useMemo, useRef, useState } from 'react';
import type { ShotPrompt } from '../types';
import type { StudioToolContext } from '../mcp/toolModules';
import { planSoundItems, planTransitions } from '../services/cuePlan';
import { applyPlannedTransitions, placeSounds, placeTextCards, shotSpans, type PlacedSound } from '../services/cueTimeline';
import { DEFAULT_CARD_STYLE, planTextCards, usesAppTextCard } from '../services/textCard';
import { getSoundAudioServices } from '../workspaces/sound-pro/audioServices';
import { confirmAction, notify } from '../services/appDialogs';

type Props = {
  shots: ShotPrompt[];
  /** The app's timeline and media context. Without it the buttons say what is missing. */
  context?: StudioToolContext;
};

/** Builds the planned soundtrack and transitions (from each shot's cues) on the Timeline. */
export const CuePlanPanel: React.FC<Props> = ({ shots, context }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const cancelRef = useRef(false);

  const withCues = useMemo(() => shots.filter((shot) => shot.musicCue?.trim() || shot.sfxCue?.trim() || shot.plannedTransition?.trim()), [shots]);
  const musicShots = shots.filter((shot) => shot.musicCue?.trim()).length;
  const sfxShots = shots.filter((shot) => shot.sfxCue?.trim()).length;
  const transitionShots = shots.filter((shot) => shot.plannedTransition?.trim()).length;
  const cardShots = shots.filter((shot) => usesAppTextCard(shot)).length;
  if (withCues.length === 0 && cardShots === 0) return null;

  const needClips = () => {
    if (!context) { notify('The timeline is not available here.', { tone: 'warning' }); return null; }
    const spans = shotSpans(context.getState(), shots);
    if (spans.size === 0) { notify('No shot has a clip on the Timeline yet. Send the filmed clips to the Timeline first, then build the soundtrack.', { tone: 'warning' }); return null; }
    return spans;
  };

  const buildSoundtrack = async () => {
    const spans = needClips();
    if (!spans || !context) return;
    const { items, skipped } = planSoundItems(shots, spans);
    if (items.length === 0) { notify(skipped[0] || 'There is no sound to build from the cues.', { tone: 'info' }); return; }
    const music = items.filter((item) => item.kind === 'music').length;
    const effects = items.length - music;
    const agreed = await confirmAction(
      `${music} music track${music === 1 ? '' : 's'} and ${effects} sound effect${effects === 1 ? '' : 's'} will be generated and placed on the Timeline. Each one spends provider credits.${skipped.length ? `\n\nSkipped: ${skipped.length} (${skipped[0]})` : ''}\n\nYou can stop part-way; what is made stays.`,
      { title: 'Build soundtrack from cues?', confirmLabel: `Generate ${items.length}` },
    );
    if (!agreed) return;
    cancelRef.current = false;
    const placed: PlacedSound[] = [];
    let failed = 0;
    let lastError = '';
    const services = getSoundAudioServices();
    for (let index = 0; index < items.length; index += 1) {
      if (cancelRef.current) break;
      const item = items[index];
      setBusy(`Making ${item.kind === 'music' ? 'music' : 'sound effect'} ${index + 1} of ${items.length}`);
      try {
        const media = await services.lyriaMusic(item.prompt, { duration: Math.min(item.kind === 'music' ? 120 : 60, Math.max(item.kind === 'music' ? 4 : 2, Math.round(item.duration))) });
        placed.push({ media: { ...media, name: `${item.kind === 'music' ? 'Music' : 'SFX'} · shot${item.shots.length > 1 ? 's' : ''} ${item.shots.join(', ')}` }, start: item.start, kind: item.kind });
      } catch (error) {
        failed += 1;
        lastError = error instanceof Error ? error.message : String(error);
      }
    }
    setBusy(null);
    const result = placeSounds(context, placed);
    notify(
      `${result.placed} sound${result.placed === 1 ? '' : 's'} placed on the Timeline${failed ? `; ${failed} failed (${lastError})` : ''}${cancelRef.current ? '; stopped early' : ''}.`,
      { tone: failed ? 'warning' : 'success' },
    );
  };

  const placeCards = () => {
    const spans = needClips();
    if (!spans || !context) return;
    const { cards, noClip } = planTextCards(shots, spans);
    if (cards.length === 0) { notify(noClip.length ? `${noClip.length} card${noClip.length === 1 ? ' has' : 's have'} no clip on the Timeline yet.` : 'No shot has a text card.', { tone: 'info' }); return; }
    const existing = context.getState().timelineClips.filter((clip) => clip.id.startsWith('card-') && clip.textConfig && cards.some((card) => card.text === clip.textConfig?.content && Math.abs(card.start - clip.start) < 0.05));
    const fresh = cards.filter((card) => !existing.some((clip) => clip.textConfig?.content === card.text && Math.abs(card.start - clip.start) < 0.05));
    if (fresh.length === 0) { notify('Every text card is already on the Timeline.', { tone: 'info' }); return; }
    const makeMedia = (name: string, duration: number) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1920; canvas.height = 1080;
      return { id: `text-card-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`, name, type: 'image' as const, url: canvas.toDataURL('image/png'), source: 'generated' as const, duration, generatedBy: 'Text card' };
    };
    const result = placeTextCards(context, fresh.map((card) => ({ text: card.text, start: card.start, duration: card.duration, style: DEFAULT_CARD_STYLE })), makeMedia);
    notify(`${result.placed} text card${result.placed === 1 ? '' : 's'} drawn on the Timeline${noClip.length ? `; ${noClip.length} have no clip yet` : ''}.`, { tone: 'success' });
  };

  const applyTransitions = () => {
    if (!context) { notify('The timeline is not available here.', { tone: 'warning' }); return; }
    const { assignments, unreadable } = planTransitions(shots);
    if (assignments.length === 0) { notify(unreadable.length ? `No transition could be read. ${unreadable[0]}` : 'No shot has a planned transition.', { tone: 'info' }); return; }
    const result = applyPlannedTransitions(context, shots, assignments);
    const notes = [
      result.noClip.length ? `${result.noClip.length} shot${result.noClip.length === 1 ? ' has' : 's have'} no clip on the Timeline yet` : '',
      unreadable.length ? `${unreadable.length} could not be read (${unreadable[0]})` : '',
    ].filter(Boolean).join('; ');
    notify(`${result.applied} transition${result.applied === 1 ? '' : 's'} set on the Timeline${notes ? `. ${notes}` : '.'}`, { tone: result.applied ? 'success' : 'warning' });
  };

  return (
    <div className="batch-controls" role="group" aria-label="Soundtrack and transitions from the planned cues">
      <span className="batch-controls__status" role="status">
        {cardShots > 0 ? `${cardShots} text card${cardShots === 1 ? '' : 's'} · ` : ''}Planned: {musicShots} music cue{musicShots === 1 ? '' : 's'}, {sfxShots} sound effect{sfxShots === 1 ? '' : 's'}, {transitionShots} transition{transitionShots === 1 ? '' : 's'}
      </span>
      {busy
        ? <button type="button" className="app-button app-secondary" onClick={() => { cancelRef.current = true; }}>{busy} · Stop</button>
        : (
          <>
            <button type="button" className="app-button app-secondary" disabled={musicShots + sfxShots === 0} onClick={() => { void buildSoundtrack(); }} title="Generate music and sound effects from the cues and place them on the Timeline">Build soundtrack from cues</button>
            <button type="button" className="app-button app-secondary" disabled={cardShots === 0} onClick={placeCards} title="Draw each title and chapter card's exact words as a text clip held for the whole shot">Place text cards ({cardShots})</button>
            <button type="button" className="app-button app-secondary" disabled={transitionShots === 0} onClick={applyTransitions} title="Set each shot's planned transition on its Timeline clip">Apply planned transitions</button>
          </>
        )}
    </div>
  );
};
