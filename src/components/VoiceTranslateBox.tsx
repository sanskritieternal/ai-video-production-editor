// "Translate" box of the Voice page: the script is translated by the text provider chosen in Settings, line by line, with the
// speaker names, [pause], [interrupt] and [[shown|spoken]] carried over. The translation can be read and edited here before it
// goes into the text box, the original and each translation are kept as versions, and once the lines have been spoken their
// measured length is compared with the original's. The rules live in services/voiceTranslate.ts.
import React, { useRef, useState } from 'react';
import { notify } from '../services/appDialogs';
import { describePipelineTextSelection, getPipelineTextAvailability } from '../services/pipelineTextService';
import { translationAnswers } from '../services/voiceAnswersApp';
import {
  LANGUAGES, findLanguage, fitVerdict, parseKeepList, shortenLine, suggestVoiceFor, translateScript, voiceLanguageCode,
  type Language, type TranslatedLine, type VoiceChoice,
} from '../services/voiceTranslate';

type Mode = 'same' | 'fit';
type Version = { id: string; label: string; text: string };
type Result = { target: Language; lines: TranslatedLine[] };

const STORAGE_KEY = 'voice_studio_translate_v1';
const loadSaved = (): { target: string; mode: Mode; keep: string } => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}') as Record<string, unknown>;
    return {
      target: typeof saved.target === 'string' && findLanguage(saved.target) ? saved.target : 'hi',
      mode: saved.mode === 'same' ? 'same' : 'fit',
      keep: typeof saved.keep === 'string' ? saved.keep : '',
    };
  } catch { return { target: 'hi', mode: 'fit', keep: '' }; }
};

type Props = {
  /** The script in the Voice page's text box. */
  text: string;
  setText: (text: string) => void;
  /** Speaker and character names: kept as names, never translated. */
  names: string[];
  /** The measured length of a script line that has been spoken, or undefined. */
  secondsFor: (rawLine: string) => number | undefined;
  engine: string;
  voice: string;
  voices: VoiceChoice[];
  onUseVoice: (voice: string) => void;
  /** How a spoken translation of a line fits, when something knows better than its length against the original's (a dub: its fit mode and the quiet after its slot). */
  fitFor?: (rawLine: string, seconds: number) => ReturnType<typeof fitVerdict> | null;
  /** The language the script is in, when it is known (a transcribed clip). */
  sourceCode?: string;
};

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

const VoiceTranslateBox: React.FC<Props> = ({ text, setText, names, secondsFor, fitFor, engine, voice, voices, onUseVoice, sourceCode }) => {
  const saved = useRef(loadSaved());
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState(saved.current.target);
  const [mode, setMode] = useState<Mode>(saved.current.mode);
  const [keepText, setKeepText] = useState(saved.current.keep);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [versions, setVersions] = useState<Version[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  // Ask the model again even where its answer was kept (for new wording).
  const [again, setAgain] = useState(false);
  const cancelRef = useRef(false);

  const remember = (patch: Partial<{ target: string; mode: Mode; keep: string }>) => {
    saved.current = { ...saved.current, ...patch };
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved.current)); } catch { /* storage blocked */ }
  };

  const ask = async (prompt: string, shape: 'lines' | 'line' = 'lines') => (await import('../services/geminiService')).askVoiceTranslation(prompt, shape);

  const translate = async () => {
    const language = findLanguage(target);
    if (!language || busy) return;
    // A text that is one of the versions is translated from the original, not from another translation.
    const known = versions.find((version) => version.text === text);
    const original = known ? (versions.find((version) => version.id === 'original') ?? known) : null;
    const source = original ? original.text : text;
    if (!source.trim()) { notify('Write or paste the script to translate first.', { tone: 'info' }); return; }
    const availability = getPipelineTextAvailability();
    if (!availability.available) { notify(availability.reason || 'No text provider is ready. Choose one in Settings.', { tone: 'warning' }); return; }
    cancelRef.current = false;
    setError(null);
    setBusy('Translating…');
    const extra = parseKeepList(keepText);
    try {
      const outcome = await translateScript(source, {
        target: language, source: findLanguage(sourceCode) ?? null, mode, keep: [...new Set([...names, ...extra.keep])], glossary: extra.glossary, secondsFor, ask: (prompt) => ask(prompt),
        // What the model answered before is kept (under this provider and model), so the same script gives the same words; "New wording" asks again.
        answers: translationAnswers(describePipelineTextSelection()), fresh: again,
        isCancelled: () => cancelRef.current,
        onProgress: (done, total) => setBusy(`Translating… ${done} of ${total} lines`),
      });
      if (!outcome.translatedCount) { setError(cancelRef.current ? 'Stopped before anything was translated.' : 'The model gave no translation. Try again, or choose another text provider in Settings.'); return; }
      setVersions((previous) => [
        ...(original ? previous : [{ id: 'original', label: 'Original', text: source }]).filter((version) => version.id !== language.code),
        { id: language.code, label: language.name, text: outcome.text },
      ]);
      setResult({ target: language, lines: outcome.lines });
      notify(`${outcome.translatedCount} line${outcome.translatedCount === 1 ? '' : 's'} translated into ${language.name}${outcome.unanswered ? `; ${outcome.unanswered} could not be translated and stay as they were` : ''}${outcome.reused ? ` (${outcome.reused === 1 ? 'one answer of the model was' : `${outcome.reused} answers of the model were`} kept from before: tick New wording to ask again)` : ''}. Read them below, then press "Use this translation".`, { tone: outcome.unanswered ? 'warning' : 'success' });
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(null);
    }
  };

  const assemble = (lines: TranslatedLine[]) => lines.map((line) => line.translated).join('\n');

  const editLine = (index: number, value: string) => {
    if (!result) return;
    const lines = result.lines.map((line, position) => (position === index ? { ...line, translated: value } : line));
    // When the text box shows this translation, an edit goes there too, so Speak uses it.
    if (text === assemble(result.lines)) setText(assemble(lines));
    setResult({ ...result, lines });
    setVersions((previous) => previous.map((version) => (version.id === result.target.code ? { ...version, text: assemble(lines) } : version)));
  };

  const shorten = async (index: number, sourceSeconds: number, currentSeconds: number) => {
    if (!result || busy) return;
    setBusy('Shortening one line…');
    try {
      const shorter = await shortenLine(result.lines[index].translated, { target: result.target, seconds: sourceSeconds, currentSeconds, ask: (prompt) => ask(prompt, 'line') });
      editLine(index, shorter.text);
      notify(shorter.notes[0] || 'A shorter line is in the list. Speak again to measure it.', { tone: shorter.notes.length ? 'warning' : 'success' });
    } catch (failure) {
      notify(errorText(failure), { tone: 'warning' });
    } finally {
      setBusy(null);
    }
  };

  const suggestion = result && (engine === 'edge' || engine === 'azure') && voiceLanguageCode(voice) !== result.target.code
    ? suggestVoiceFor(result.target.code, voices, voices.find((entry) => entry.name === voice)?.gender)
    : undefined;
  const translations = versions.filter((version) => version.id !== 'original');
  const provider = describePipelineTextSelection();

  return (
    <div className="rounded-lg border border-fg/10 p-2" data-testid="voice-translate">
      <button type="button" className="flex min-h-[22px] w-full items-center justify-between text-left text-xs" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span><strong>Translate:</strong> {translations.length ? translations.map((version) => version.label).join(', ') : 'not used'}</span>
        <span className="text-fg-subtle">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <div className="mt-2 flex flex-col gap-2">
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-xs text-fg-muted">Into
              <select className="app-select app-select--compact text-xs" value={target} onChange={(event) => { setTarget(event.target.value); remember({ target: event.target.value }); }} aria-label="Translate into">
                {LANGUAGES.map((language) => <option key={language.code} value={language.code}>{language.name} · {language.native}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-fg-muted">How
              <select className="app-select app-select--compact text-xs" value={mode} onChange={(event) => { setMode(event.target.value as Mode); remember({ mode: event.target.value as Mode }); }} aria-label="Translation style">
                <option value="fit">Match the time</option>
                <option value="same">Same meaning</option>
              </select>
            </label>
            <button type="button" className="app-button app-primary text-xs" disabled={Boolean(busy)} onClick={() => void translate()} data-testid="voice-translate-run">Translate</button>
            <label className="flex items-center gap-1 text-[11px] text-fg-muted" title="The model's answers are kept, so translating the same script again gives the same words and costs nothing. Tick this to ask the model again for new wording.">
              <input type="checkbox" checked={again} onChange={(event) => setAgain(event.target.checked)} aria-label="Ask the model again for new wording" data-testid="voice-translate-again" />
              New wording
            </label>
            {busy && <button type="button" className="app-button text-xs" onClick={() => { cancelRef.current = true; }}>Stop</button>}
            {busy && <span className="text-[11px] text-accent" role="status">{busy}</span>}
          </div>
          <label className="flex flex-col gap-1 text-xs text-fg-muted">Keep as names, or always translate a term one way (one per line: <code>Ravi</code> or <code>Ekadashi = एकादशी</code>)
            <textarea className="app-input min-h-[44px] resize-y text-xs" rows={2} value={keepText} onChange={(event) => { setKeepText(event.target.value); remember({ keep: event.target.value }); }} aria-label="Names and terms" />
          </label>
          <p className="text-[11px] text-fg-subtle">
            {findLanguage(sourceCode) ? `From ${findLanguage(sourceCode)!.name}. ` : ''}Uses {provider} (Settings → text provider). Speaker names{names.length ? ` (${names.slice(0, 4).join(', ')}${names.length > 4 ? '…' : ''})` : ''}, <code>[pause]</code>, <code>[interrupt]</code> and <code>[[shown|spoken]]</code> are carried over untouched. “Match the time” tells the model how long each line takes to say.
          </p>
          {error && <p className="rounded-lg bg-danger/10 p-2 text-xs text-danger" role="alert">{error}</p>}
          {translations.length > 0 && (
            <div className="flex flex-wrap items-center gap-1" data-testid="voice-translate-versions">
              <span className="text-[11px] text-fg-subtle">In the text box:</span>
              {versions.map((version) => (
                <button key={version.id} type="button" className={`rounded-md border px-2 py-0.5 text-[11px] ${version.text === text ? 'border-accent/40 bg-accent/10 text-accent' : 'border-fg/10 text-fg-muted hover:text-fg'}`} onClick={() => setText(version.text)} aria-pressed={version.text === text}>{version.label}</button>
              ))}
            </div>
          )}
          {suggestion && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-warn/10 p-2 text-[11px] text-warn" data-testid="voice-translate-voice">
              <span>The voice now speaks {findLanguage(voiceLanguageCode(voice))?.name || 'another language'}, not {result!.target.name}.</span>
              <button type="button" className="app-button app-secondary text-[11px]" onClick={() => onUseVoice(suggestion.name)}>Use {suggestion.name.split('-').slice(2).join(' ').replace(/Neural$/, '')} ({result!.target.name})</button>
            </div>
          )}
          {result && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs"><strong>{result.target.name}</strong> · {result.lines.filter((line) => line.wasTranslated).length} lines</span>
                <button type="button" className="app-button app-secondary ml-auto text-[11px]" onClick={() => setText(assemble(result.lines))} data-testid="voice-translate-use">Use this translation</button>
              </div>
              <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1" aria-label="Translated lines" data-testid="voice-translate-lines">
                {result.lines.map((line, index) => {
                  if (!line.raw.trim() || !line.wasTranslated && !line.notes.length) return null;
                  const measuredSource = secondsFor(line.raw);
                  const measuredTarget = line.wasTranslated ? secondsFor(line.translated) : undefined;
                  const sourceSeconds = measuredSource ?? line.sourceSeconds;
                  const verdict = measuredTarget && sourceSeconds ? (fitFor?.(line.raw, measuredTarget) ?? fitVerdict(sourceSeconds, measuredTarget)) : null;
                  return (
                    <li key={index} className="flex flex-col gap-1 rounded-md border border-fg/10 p-2 text-xs" data-testid="voice-translate-line">
                      <div className="line-clamp-2 text-[11px] text-fg-muted" title={line.raw}>{line.raw}</div>
                      <textarea className="app-input resize-y text-xs" rows={2} value={line.translated} onChange={(event) => editLine(index, event.target.value)} aria-label={`Translation of line ${index + 1}`} />
                      <div className="flex flex-wrap items-center gap-2">
                        {verdict && <span className={`rounded px-1.5 py-0.5 text-[10px] ${verdict.level === 'long' ? 'bg-danger/15 text-danger' : verdict.level === 'tight' ? 'bg-warn/15 text-warn' : 'bg-success/15 text-success'}`} data-testid="voice-translate-fit">{verdict.label}{measuredSource ? '' : ' (original estimated)'}</span>}
                        {!verdict && line.wasTranslated && <span className="text-[10px] text-fg-subtle">Speak it to measure how long it takes{sourceSeconds ? ` (the original takes ${measuredSource ? '' : 'about '}${sourceSeconds.toFixed(1)} s)` : ''}.</span>}
                        {verdict && (verdict.level === 'long' || verdict.level === 'tight') && sourceSeconds && measuredTarget && (
                          <button type="button" className="app-button text-[10px]" disabled={Boolean(busy)} onClick={() => void shorten(index, sourceSeconds, measuredTarget)} data-testid="voice-translate-shorten">Shorter</button>
                        )}
                      </div>
                      {line.notes.map((note, position) => <div key={position} className="text-[10px] text-warn">{note}</div>)}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default VoiceTranslateBox;
