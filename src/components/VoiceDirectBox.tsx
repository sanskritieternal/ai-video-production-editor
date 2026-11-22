// "Direct the line" box of the Voice page (future-improve/voice-repos-research.md, F5): a note in plain words ("angrier, a bit faster") is turned into the
// mood and speed tags of the line the cursor is on, or of the selected lines. The words are read by a small fixed grammar (services/voiceDirect.ts),
// with no model; when they are not understood the text provider chosen in Settings can be asked, if the user allows it, and only the note and
// the line's current mood and speed are sent, never the line. The change can be undone.
import React, { useState } from 'react';
import { describePipelineTextSelection, getPipelineTextAvailability } from '../services/pipelineTextService';
import { describeDeliveryOf, directLines, directionPrompt, linesAt, parseDirectionAnswer, speakerAt, type DirectedText } from '../services/voiceDirect';

type Props = {
  text: string;
  setText: (value: string) => void;
  /** The selection of the script's text box: the cursor when nothing is selected. */
  selection: () => { start: number; end: number };
};

const KEY = 'voice_direct_provider_v1';
const loadAsk = (): boolean => { try { return window.localStorage.getItem(KEY) === 'on'; } catch { return false; } };
const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

const VoiceDirectBox: React.FC<Props> = ({ text, setText, selection }) => {
  const [note, setNote] = useState('');
  const [askProvider, setAskProvider] = useState(loadAsk);
  const [busy, setBusy] = useState(false);
  // Direct every line of the speaker the cursor is in, not only the line (each line is read against what it says now).
  const [wholeSpeaker, setWholeSpeaker] = useState(false);
  const [report, setReport] = useState<{ tone: 'ok' | 'warn'; lines: string[] } | null>(null);
  const [undo, setUndo] = useState<string | null>(null);

  const chooseAsk = (value: boolean) => {
    setAskProvider(value);
    try { window.localStorage.setItem(KEY, value ? 'on' : 'off'); } catch { /* storage blocked */ }
  };

  const describe = (result: DirectedText, asked: boolean): string[] => {
    const worked = result.lines.filter((entry) => !entry.skipped);
    const lines = worked.map((entry) => (entry.changed
      ? `Line ${entry.number}: ${describeDeliveryOf(entry.after)}${entry.before ? ` (was ${describeDeliveryOf(entry.before)})` : ''}`
      : `Line ${entry.number}: already ${describeDeliveryOf(entry.after)}`));
    if (result.unknown.length) lines.push(`Not understood, so left out: ${result.unknown.join(' ')}.`);
    if (asked) lines.push('The text provider was asked what the words mean.');
    return lines;
  };

  const apply = async () => {
    if (busy) return;
    const direction = note.trim();
    if (!direction) { setReport({ tone: 'warn', lines: ['Write what the line should sound like: "angrier", "a bit faster", "sad and slow".'] }); return; }
    const { start, end } = selection();
    let indexes = linesAt(text, start, end);
    let who = '';
    if (wholeSpeaker) {
      const found = speakerAt(text, indexes[0]);
      if (!found.speaker) { setReport({ tone: 'warn', lines: ['The cursor is not in a line of a speaker. Put it in a line that starts with a name, or turn off "every line of this speaker".'] }); return; }
      indexes = found.indexes;
      who = found.speaker;
    }
    let result = directLines(text, indexes, direction);
    if (!result.lines.some((entry) => !entry.skipped)) {
      const reasons = result.lines.filter((entry) => entry.skipped && entry.skipped !== 'no words to direct').slice(0, 3).map((entry) => `Line ${entry.number}: ${entry.skipped}.`);
      setReport({ tone: 'warn', lines: reasons.length ? reasons : ['There are no words on that line to direct. Put the cursor in a line of the script, or select some lines.'] });
      return;
    }
    let asked = false;
    if (!result.understood && askProvider) {
      const availability = getPipelineTextAvailability();
      if (!availability.available) { setReport({ tone: 'warn', lines: [availability.reason || 'No text provider is ready. Choose one in Settings.'] }); return; }
      setBusy(true);
      try {
        const first = result.lines.find((entry) => !entry.skipped);
        const answer = parseDirectionAnswer(await (await import('../services/geminiService')).askVoiceTranslation(directionPrompt(direction, first?.before), 'line'));
        if (answer === null) { setReport({ tone: 'warn', lines: ['The text provider\'s answer could not be read. Try other words.'] }); return; }
        // A plain answer (no mood, no speed) is a delivery too: the line becomes plain.
        result = directLines(text, indexes, direction, answer ?? {});
        asked = true;
      } catch (error) {
        setReport({ tone: 'warn', lines: [`The text provider could not be asked: ${errorText(error)}`] });
        return;
      } finally {
        setBusy(false);
      }
    }
    if (!result.understood) {
      setReport({ tone: 'warn', lines: [`Not understood: ${result.unknown.join(' ') || direction}. Try a mood (sad, angry, whispering…), "faster", "a bit slower", "20% faster" or "neutral"${askProvider ? '.' : ', or let the text provider help below.'}`] });
      return;
    }
    if (result.changed) { setUndo(text); setText(result.text); }
    setReport({ tone: 'ok', lines: [...(who ? [`Every line of ${who}:`] : []), ...describe(result, asked)] });
  };

  const undoLast = () => {
    if (undo === null) return;
    setText(undo);
    setUndo(null);
    setReport({ tone: 'ok', lines: ['The last direction is undone.'] });
  };

  return (
    <div className="rounded-lg border border-fg/10 p-2" data-testid="voice-direct">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <strong>Direct the line:</strong>
        <input className="app-input app-input--compact min-w-[10rem] flex-1 text-xs" placeholder="angrier, a bit faster · sad and slow · बहुत उदास · ખૂબ ગુસ્સામાં" value={note}
          onChange={(event) => setNote(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void apply(); }} aria-label="Direction for the line" data-testid="voice-direct-note" />
        <button type="button" className="app-button app-secondary text-[11px]" disabled={busy} onClick={() => void apply()} data-testid="voice-direct-apply">{busy ? 'Asking…' : 'Direct'}</button>
        <button type="button" className="app-button text-[11px]" disabled={undo === null} onClick={undoLast} data-testid="voice-direct-undo">Undo</button>
      </div>
      <p className="mt-1 text-[11px] text-fg-subtle">Applies to the line the cursor is on, or the selected lines, and writes it as <code>[mood: …]</code> and <code>[speed: …]</code> (or the mood after the speaker's name). A note is read against what the line says now: "angrier" on an angry line is "very angry".</p>
      <label className="mt-1 flex items-center gap-1 text-[11px] text-fg-muted" title="Every line the speaker of the cursor's line says, with the unnamed lines that go on after theirs. Each line is read against what it says now.">
        <input type="checkbox" checked={wholeSpeaker} onChange={(event) => setWholeSpeaker(event.target.checked)} aria-label="Every line of this speaker" data-testid="voice-direct-speaker" />
        every line of this speaker, not only this line
      </label>
      <label className="mt-1 flex items-start gap-1 text-[11px] text-fg-muted" title="Only your note and the line's current mood and speed are sent, never the line.">
        <input type="checkbox" checked={askProvider} onChange={(event) => chooseAsk(event.target.checked)} aria-label="Ask the text provider when the words are not understood" data-testid="voice-direct-provider" />
        <span>When the words are not understood, ask the text provider ({describePipelineTextSelection()}). Only the note and the line's current mood and speed are sent, not the line.</span>
      </label>
      {report && (
        <ul className={`mt-1 flex flex-col gap-0.5 text-[11px] ${report.tone === 'warn' ? 'text-warn' : 'text-fg-muted'}`} role="status" data-testid="voice-direct-result">
          {report.lines.map((line, index) => <li key={index}>{line}</li>)}
        </ul>
      )}
    </div>
  );
};

export default VoiceDirectBox;
