import React, { useEffect, useMemo, useState } from 'react';
import { ASK_ABOVE_WORDS, IMPORT_LIMITS, chaptersToText, describeImport, limitScriptText, type ImportedScript } from '../services/scriptImport';
import { useDialogFocus } from '../hooks/useDialogFocus';

type Props = {
  script: ImportedScript;
  /** What the page does with the text: ScriptFlow splits it into scenes, the Voice page reads it. */
  purpose: string;
  /** The text of the chapters chosen, and a sentence for the page to say. */
  onUse: (text: string, summary: string) => void;
  onCancel: () => void;
};

/** A document with many chapters (a book) asks which to load: a whole book would be thousands of lines. */
const ScriptImportDialog: React.FC<Props> = ({ script, purpose, onUse, onCancel }) => {
  const dialogRef = React.useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef);
  const [chosen, setChosen] = useState<number[]>(() => script.chapters.map((_chapter, index) => index));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const picked = useMemo(() => script.chapters.filter((_chapter, index) => chosen.includes(index)), [script, chosen]);
  const words = picked.reduce((sum, chapter) => sum + chapter.words, 0);
  const toggle = (index: number) => setChosen((previous) => (previous.includes(index) ? previous.filter((entry) => entry !== index) : [...previous, index].sort((a, b) => a - b)));
  const use = () => {
    const full = chaptersToText(script.chapters, chosen);
    const { text, cut } = limitScriptText(full, IMPORT_LIMITS.textChars);
    onUse(text, `${picked.length} chapter${picked.length === 1 ? '' : 's'} (${words.toLocaleString('en-US')} words) from ${script.title || script.name} loaded${cut ? `; the last ${cut.toLocaleString('en-US')} characters were left out because the text is too long` : ''}.`);
  };

  return (
    <div ref={dialogRef} className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Choose chapters to load"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-fg/10 bg-panel text-fg shadow-xl" data-testid="script-import-dialog">
        <div className="border-b border-fg/10 px-4 py-3">
          <h2 className="text-base font-semibold leading-tight">Which chapters should be loaded?</h2>
          <p className="text-xs text-fg-muted" data-testid="script-import-summary">{describeImport(script)} {script.words > ASK_ABOVE_WORDS ? `That is a lot for ${purpose}; choose the part you want.` : ''}</p>
        </div>
        <div className="flex items-center gap-2 border-b border-fg/10 px-4 py-2 text-xs">
          <button type="button" className="app-button text-[11px]" onClick={() => setChosen(script.chapters.map((_chapter, index) => index))}>All</button>
          <button type="button" className="app-button text-[11px]" onClick={() => setChosen([])}>None</button>
          <span className="ml-auto text-fg-muted">{picked.length} of {script.chapters.length} chosen · {words.toLocaleString('en-US')} words</span>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto px-4 py-2" aria-label="Chapters" data-testid="script-import-chapters">
          {script.chapters.map((chapter, index) => (
            <li key={index} className="border-b border-fg/5 py-1.5 text-xs last:border-0">
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={chosen.includes(index)} onChange={() => toggle(index)} aria-label={`Load ${chapter.title}`} />
                <span className="min-w-0 flex-1 truncate">{chapter.title}</span>
                <span className="shrink-0 text-fg-subtle">{chapter.words.toLocaleString('en-US')} words</span>
              </label>
            </li>
          ))}
        </ul>
        {script.notes.length > 0 && <p className="border-t border-fg/10 px-4 py-2 text-[11px] text-fg-subtle">{script.notes.join(' ')}</p>}
        <div className="flex items-center justify-end gap-2 border-t border-fg/10 px-4 py-3">
          <button type="button" className="app-button text-xs" onClick={onCancel}>Cancel</button>
          <button type="button" className="app-button app-primary text-xs" disabled={!picked.length} onClick={use} data-testid="script-import-use">Load {picked.length} chapter{picked.length === 1 ? '' : 's'}</button>
        </div>
      </div>
    </div>
  );
};

export default ScriptImportDialog;
