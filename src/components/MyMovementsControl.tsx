import React, { useState } from 'react';
import {
  CUSTOM_MOVEMENT_LABEL_MAX, CUSTOM_MOVEMENT_PROMPT_MAX, addCustomMovement, isCustomMovementId, loadCustomMovements, removeCustomMovement,
} from '../services/customMovements';

type Props = {
  /** The movement id stored on the shot. */
  selectedId?: string;
  /** Called with the id to use on this shot: the new movement after Save, 'none' after the selected one is removed. */
  onSelect: (presetId: string) => void;
};

/** "My movements" (APP-189): save your own camera movement (name and prompt text), and remove the selected one. */
const MyMovementsControl: React.FC<Props> = ({ selectedId, onSelect }) => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [prompt, setPrompt] = useState('');
  const [error, setError] = useState('');

  const saved = loadCustomMovements();
  const selected = isCustomMovementId(selectedId) ? saved.find((item) => item.id === selectedId) : undefined;
  const missing = isCustomMovementId(selectedId) && !selected;

  const close = () => { setOpen(false); setName(''); setPrompt(''); setError(''); };

  const save = () => {
    const result = addCustomMovement(name, prompt);
    if (result.ok === false) { setError(result.error); return; }
    close();
    onSelect(result.movement.id);
  };

  const remove = () => {
    if (!selected) return;
    // The shot first leaves the movement (its line is taken out of the motion prompt), then the movement is deleted.
    onSelect('none');
    removeCustomMovement(selected.id);
  };

  const field = 'w-full bg-panel text-fg text-xs p-2 rounded border border-line focus:border-accent';
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2 text-[10px]">
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className="text-accent hover:underline">+ Add my movement</button>
        )}
        {selected && (
          <button type="button" onClick={remove} title={`Remove "${selected.label}" from My movements`} aria-label={`Remove ${selected.label} from My movements`} className="text-fg-subtle hover:text-fg">x Remove "{selected.label}"</button>
        )}
      </div>
      {missing && (
        <div className="text-[10px] text-warn">This shot uses a saved movement that is no longer in My movements. Pick another movement.</div>
      )}
      {open && (
        <div className="space-y-1 p-2 rounded border border-line bg-panel/60">
          <input type="text" value={name} maxLength={CUSTOM_MOVEMENT_LABEL_MAX} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder="Name, e.g. Slow creep" className={field} aria-label="Movement name" />
          <textarea value={prompt} maxLength={CUSTOM_MOVEMENT_PROMPT_MAX} rows={2} onChange={(e) => { setPrompt(e.target.value); setError(''); }} placeholder="Prompt text, e.g. camera creeps slowly forward" className={field} aria-label="Movement prompt text" />
          {error && <div className="text-[10px] text-warn">{error}</div>}
          <div className="flex items-center gap-2 text-[10px]">
            <button type="button" onClick={save} className="px-2 py-1 rounded bg-accent-fill/40 border border-accent/50 text-accent font-bold">Save</button>
            <button type="button" onClick={close} className="px-2 py-1 rounded border border-line text-fg-muted hover:text-fg">Cancel</button>
            <span className="text-fg-subtle ml-auto">{prompt.length}/{CUSTOM_MOVEMENT_PROMPT_MAX}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyMovementsControl;
