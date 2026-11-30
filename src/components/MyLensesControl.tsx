import React, { useState } from 'react';
import {
  CUSTOM_LENS_LABEL_MAX, CUSTOM_LENS_PROMPT_MAX, addCustomLens, isCustomLensId, loadCustomLenses, removeCustomLens,
} from '../services/customLenses';

type Props = {
  /** The lens id chosen now. */
  selectedId?: string;
  /** Names of the built-in lenses, so a saved lens cannot copy one. */
  builtInLabels: string[];
  /** Called with the id to use: the new lens after Save, 'auto' after the selected one is removed. */
  onSelect: (lensId: string) => void;
  /** Called after the saved list changed, so the page reloads its lens list. */
  onChanged: () => void;
};

/** "My lenses" (APP-195): save your own lens (name and prompt text), and remove the selected one. Same form as My movements. */
const MyLensesControl: React.FC<Props> = ({ selectedId, builtInLabels, onSelect, onChanged }) => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [prompt, setPrompt] = useState('');
  const [error, setError] = useState('');

  const saved = loadCustomLenses();
  const selected = isCustomLensId(selectedId) ? saved.find((item) => item.id === selectedId) : undefined;

  const close = () => { setOpen(false); setName(''); setPrompt(''); setError(''); };

  const save = () => {
    const result = addCustomLens(name, prompt, builtInLabels);
    if (result.ok === false) { setError(result.error); return; }
    close();
    onChanged();
    onSelect(result.lens.id);
  };

  const remove = () => {
    if (!selected) return;
    onSelect('auto');
    removeCustomLens(selected.id);
    onChanged();
  };

  const field = 'w-full bg-panel text-fg text-xs p-2 rounded border border-line focus:border-accent';
  return (
    <div className="space-y-1 px-1">
      <div className="flex items-center gap-3 text-[10px]">
        {!open && <button type="button" onClick={() => setOpen(true)} className="text-accent hover:underline">+ Add my lens</button>}
        {selected && (
          <button type="button" onClick={remove} title={`Remove "${selected.label}" from My lenses`} aria-label={`Remove ${selected.label} from My lenses`} className="text-fg-subtle hover:text-fg">x Remove "{selected.label}"</button>
        )}
      </div>
      {open && (
        <div className="space-y-1 p-2 rounded border border-line bg-panel/60 max-w-md">
          <input type="text" value={name} maxLength={CUSTOM_LENS_LABEL_MAX} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder="Name, e.g. Soft portrait" className={field} aria-label="Lens name" />
          <textarea value={prompt} maxLength={CUSTOM_LENS_PROMPT_MAX} rows={2} onChange={(e) => { setPrompt(e.target.value); setError(''); }} placeholder="Prompt text, e.g. 75mm lens, soft creamy background" className={field} aria-label="Lens prompt text" />
          {error && <div className="text-[10px] text-warn">{error}</div>}
          <div className="flex items-center gap-2 text-[10px]">
            <button type="button" onClick={save} className="px-2 py-1 rounded bg-accent-fill/40 border border-accent/50 text-accent font-bold">Save</button>
            <button type="button" onClick={close} className="px-2 py-1 rounded border border-line text-fg-muted hover:text-fg">Cancel</button>
            <span className="text-fg-subtle ml-auto">{prompt.length}/{CUSTOM_LENS_PROMPT_MAX}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyLensesControl;
