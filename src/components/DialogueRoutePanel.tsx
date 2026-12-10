import React, { useRef, useState } from 'react';
import type { MediaItem, ReferenceItem, ShotPrompt, StoryBible } from '../types';
import type { StudioToolContext } from '../mcp/toolModules';
import type { SpeakingModelOptions } from '../services/videoNarrationPrompt';
import { dialogueWarnings, shotVoiceCharacter, summarizeDialogueWarnings } from '../services/dialogueRoute';
import { describeRecordingFit, planDialogueRecording, recordingLimits } from '../services/dialogueRecording';
import { describeVoiceUsed, resolveVoice } from '../services/resolveVoice';
import { settingsVoiceDefault, speakResolved } from '../services/speakResolved';
import { isNarratorVoice } from '../services/narratorVoice';
import { engineIsPaid, type VoiceEngine } from '../services/voiceStudio';
import { confirmAction, notify } from '../services/appDialogs';

type Props = {
  shots: ShotPrompt[];
  storyBible: StoryBible;
  setShotPrompts: React.Dispatch<React.SetStateAction<ShotPrompt[]>>;
  setMediaItems?: React.Dispatch<React.SetStateAction<MediaItem[]>>;
  context?: StudioToolContext;
  modelId: string;
  modelName: string;
  references: ReferenceItem[];
  speakingOptions: SpeakingModelOptions;
  /** The clip length the film is filmed at (a model with a fixed length films every clip at it). */
  clipSeconds?: number;
  /** Opens a shot's text (the Storyboard) so a long line can be shortened. */
  onOpenShotText?: (shot: number) => void;
};

const shotList = (numbers: number[]): string => `shot${numbers.length === 1 ? '' : 's'} ${numbers.join(', ')}`;

/**
 * Before filming: the speaking characters whose voice will not match on the chosen model (plan 57 stage 1), and for a model that
 * takes a recording the one button that records every speaking shot with its character's locked voice (stage 3).
 * Shows nothing when all is well and no shot goes the recording route.
 */
const DialogueRoutePanel: React.FC<Props> = ({ shots, storyBible, setShotPrompts, setMediaItems, context, modelId, modelName, references, speakingOptions, clipSeconds, onOpenShotText }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const cancelRef = useRef(false);
  const warnings = dialogueWarnings(shots, modelId, modelName, storyBible.voiceSource, speakingOptions, { references, filmChoice: storyBible.dialogueVoice });
  const characters = references.filter((reference) => reference.type === 'character');
  const recordedSecondsOf = (shot: { voiceoverUrl?: string }) => (shot.voiceoverUrl && context ? context.getState().mediaItems.find((item) => item.url === shot.voiceoverUrl)?.duration : undefined);
  const plan = planDialogueRecording({ shots, modelId, options: speakingOptions, projectSource: storyBible.voiceSource, filmChoice: storyBible.dialogueVoice, references, clipSeconds, recordedSecondsOf });
  const limits = recordingLimits(modelId);
  const tooLong = describeRecordingFit(plan.fit, limits, clipSeconds);
  if (warnings.length === 0 && plan.fit.length === 0) return null;
  const groups = summarizeDialogueWarnings(warnings);
  const apply = (numbers: number[], patch: Partial<ShotPrompt>) => {
    const wanted = new Set(numbers);
    setShotPrompts((previous) => previous.map((shot) => (wanted.has(shot.shot) ? { ...shot, ...patch } : shot)));
  };

  const record = async (redo: boolean) => {
    if (!setMediaItems) return;
    const now = planDialogueRecording({ shots, modelId, options: speakingOptions, projectSource: storyBible.voiceSource, filmChoice: storyBible.dialogueVoice, references, clipSeconds, recordedSecondsOf, redo });
    const lines = now.toRecord;
    if (lines.length === 0) { notify('Every speaking shot already has a recording.', { tone: 'info' }); return; }
    const narrator = isNarratorVoice(storyBible.narratorVoice) ? storyBible.narratorVoice : undefined;
    const resolveFor = (shot: ShotPrompt) => resolveVoice({ character: shotVoiceCharacter(shot, references), characters, narrator, defaults: settingsVoiceDefault() });
    const byCharacter = new Map<string, number>();
    let paid = false;
    for (const line of lines) {
      const resolved = resolveFor(line as ShotPrompt);
      const label = describeVoiceUsed(resolved);
      byCharacter.set(label, (byCharacter.get(label) || 0) + 1);
      if (resolved.via === 'endpoint' || engineIsPaid(resolved.settings.engine as VoiceEngine)) paid = true;
    }
    const who = [...byCharacter.entries()].map(([label, count]) => `${count} with ${label}`).join(', ');
    const missing = now.noOwnVoice.length > 0 ? `\n\n${[...new Set(now.noOwnVoice.map((entry) => entry.character))].join(', ')} ${now.noOwnVoice.length === 1 ? 'has' : 'have'} no voice chosen yet (Character Sheet, in Concept), so the default voice speaks for them.` : '';
    const long = describeRecordingFit(now.fit, limits, clipSeconds);
    const lengthNote = long.length > 0 ? `\n\n${long.length} line${long.length === 1 ? ' is' : 's are'} probably too long for ${modelName}: ${long.slice(0, 3).join(' ')}` : '';
    const agreed = await confirmAction(
      `${lines.length} line${lines.length === 1 ? '' : 's'} will be recorded in shot order: ${who}.${paid ? ' Each recording spends provider credits.' : ''}${missing}${lengthNote}\n\nThe recording is then given to ${modelName}, which moves the character's mouth to it.`,
      { title: 'Record the speaking shots?', confirmLabel: `Record ${lines.length}` },
    );
    if (!agreed) return;
    cancelRef.current = false;
    let made = 0;
    let lastError = '';
    for (let index = 0; index < lines.length; index += 1) {
      if (cancelRef.current) break;
      const line = lines[index];
      setBusy(`Recording shot ${line.shot} (${index + 1} of ${lines.length})`);
      try {
        const resolved = resolveFor(line as ShotPrompt);
        const item = await speakResolved(String(line.voiceoverText).trim(), resolved);
        const named = { ...item, name: `Shot ${line.shot} ${resolved.via === 'engine' && resolved.characterName ? `${resolved.characterName} ` : ''}Voiceover` };
        setMediaItems((previous) => [...previous, named]);
        setShotPrompts((previous) => previous.map((shot) => {
          if (shot.shot !== line.shot) return shot;
          const note = resolved.notes.length > 0 ? { analysisNotes: [...(shot.analysisNotes || []).filter((entry) => !entry.startsWith('Voice: ')), `Voice: ${resolved.notes.join(' ')}`] } : {};
          return { ...shot, voiceoverUrl: named.url, ...note };
        }));
        made += 1;
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        break;
      }
    }
    setBusy(null);
    notify(lastError
      ? `${made} of ${lines.length} recorded, then it stopped: ${lastError}`
      : `${made} speaking shot${made === 1 ? '' : 's'} recorded${cancelRef.current ? ' (stopped early)' : ''}. Check the lengths, then film.`,
    { tone: lastError ? 'warning' : 'success' });
  };

  const recorded = plan.fit.length - plan.toRecord.length;
  return (
    <div className="batch-controls" role="group" aria-label="Speaking characters">
      {groups.map((group) => {
        const fix = warnings.find((warning) => warning.kind === group.kind && warning.message === group.message)?.fix;
        return (
          <span key={`${group.kind}-${group.message}`} className="batch-controls__status" role="status" style={{ flexBasis: '100%' }}>
            {group.message} ({shotList(group.shots)}).{' '}
            {fix && <button type="button" className="app-button app-secondary text-[11px]" onClick={() => apply(group.shots, fix.patch)}>{fix.label} for {group.shots.length === 1 ? 'this shot' : `all ${group.shots.length}`}</button>}
            {!fix && group.kind === 'recording-missing' && 'Record the voice first, or choose a model that speaks.'}
            {!fix && group.kind === 'model-silent' && 'Choose a model that makes sound (or switch its sound on).'}
          </span>
        );
      })}
      {plan.fit.length > 0 && (
        <>
          <span className="batch-controls__status" role="status" style={{ flexBasis: '100%' }} data-testid="dialogue-recording-status">
            {plan.fit.length} speaking shot{plan.fit.length === 1 ? '' : 's'} on {modelName} {plan.fit.length === 1 ? 'takes' : 'take'} the character's recorded voice ({recorded} recorded, {plan.toRecord.length} to go). {limits?.length === 'follows' ? 'The clip is as long as the recording.' : limits?.length === 'fixed' ? `The clip is ${clipSeconds ? `${clipSeconds} s` : 'the film\'s length'}, so each line has to fit it.` : ''}
          </span>
          {tooLong.length > 0 && (
            <div className="text-xs text-warning" style={{ flexBasis: '100%' }} role="status" data-testid="dialogue-recording-fit">
              <p>{tooLong.length} line{tooLong.length === 1 ? ' is' : 's are'} too long for {modelName}:</p>
              <ul className="mt-1 flex flex-col gap-1">
                {tooLong.map((message, index) => {
                  const shotNumber = plan.fit.filter((line) => line.status === 'too-long')[index]?.shot;
                  return (
                    <li key={message} className="flex flex-wrap items-center gap-2">
                      <span>{message}</span>
                      {onOpenShotText && shotNumber !== undefined && <button type="button" className="app-button app-secondary text-[11px]" onClick={() => onOpenShotText(shotNumber)}>Edit the line</button>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {setMediaItems && (busy
            ? <button type="button" className="app-button app-secondary" onClick={() => { cancelRef.current = true; }}>{busy} · Stop</button>
            : (
              <>
                <button type="button" className="app-button app-primary" disabled={plan.toRecord.length === 0} onClick={() => { void record(false); }} title="Record each speaking shot with its character's locked voice, in shot order">Record the speaking shots ({plan.toRecord.length} left)</button>
                <button type="button" className="app-button app-secondary" disabled={recorded === 0} onClick={() => { void record(true); }} title="Record every speaking shot again">Redo all {plan.fit.length}</button>
              </>
            ))}
        </>
      )}
    </div>
  );
};

export default DialogueRoutePanel;
