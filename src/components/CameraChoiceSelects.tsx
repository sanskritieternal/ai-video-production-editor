import React, { useMemo } from 'react';
import { CAMERA_MOVEMENT_PRESETS, LENS_PRESET_OPTIONS, SHOT_TYPE_PRESET_OPTIONS } from '../data/shotPresetIds';
import { loadCustomMovements, mergedMovementPresets } from '../services/customMovements';
import { cameraChoiceNotes, type CameraChoice } from '../services/cameraPromptCompiler';

type Props = {
  choice: CameraChoice;
  onChange: (next: CameraChoice) => void;
  /** Classes for each dropdown, so the same controls fit a page (app-select) and a node (small card select). */
  selectClassName?: string;
  /** Classes for each field label. */
  labelClassName?: string;
  /** Add `nodrag nowheel` so a drop-down inside a node canvas does not drag the node. */
  insideNode?: boolean;
  /** Show the plain-text notes under the pickers. */
  showNotes?: boolean;
};

const optionLabel = (preset: { label: string; note?: string; caveat?: string }) =>
  preset.caveat ? `${preset.label} (${preset.caveat})` : preset.note ? `${preset.label} (may not work)` : preset.label;

/**
 * Shot type, lens and movement pickers for the places outside the Project Hub Filming page: the standalone Video page and the Camera node (audit B-036).
 * They hold a `CameraChoice` and write nothing themselves; services/cameraPromptCompiler.ts turns the choice into prompt words.
 */
export const CameraChoiceSelects: React.FC<Props> = ({ choice, onChange, selectClassName = 'app-select mt-1', labelClassName = 'text-xs uppercase tracking-[0.12em] text-fg-subtle', insideNode = false, showNotes = true }) => {
  const movements = useMemo(() => mergedMovementPresets(CAMERA_MOVEMENT_PRESETS, loadCustomMovements()), []);
  const groups = useMemo(() => [...new Set(movements.map((preset) => preset.group || 'Other'))], [movements]);
  const set = (field: keyof CameraChoice, value: string) => {
    const next: CameraChoice = { ...choice, [field]: value };
    if (field === 'movementId' && (!value || value === 'none')) next.movement2Id = '';
    onChange(next);
  };
  const noDrag = insideNode ? 'nodrag nowheel ' : '';
  const first = movements.find((preset) => preset.id === choice.movementId);
  const movementSelect = (field: 'movementId' | 'movement2Id', label: string) => (
    <label className="block">
      <span className={labelClassName}>{label}</span>
      <select aria-label={label} value={choice[field] || 'none'} onChange={(event) => set(field, event.target.value)} className={`${noDrag}${selectClassName}`}>
        {groups.map((group) => (
          <optgroup key={group} label={group}>
            {movements.filter((preset) => (preset.group || 'Other') === group).map((preset) => (
              <option key={preset.id} value={preset.id} title={preset.note}>{optionLabel(preset)}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
  const notes = showNotes ? [
    ...(first?.caveat ? [`${first.label} ${first.caveat}.`] : []),
    ...(first?.note && first.id !== 'none' ? [`${first.label}: ${first.note}`] : []),
    ...cameraChoiceNotes(choice),
  ] : [];
  return (
    <div className="space-y-2" data-automation-id="camera-choice">
      <label className="block">
        <span className={labelClassName}>Shot type</span>
        <select aria-label="Shot type" value={choice.shotTypeId || ''} onChange={(event) => set('shotTypeId', event.target.value)} className={`${noDrag}${selectClassName}`}>
          <option value="">Auto (no shot-type words)</option>
          {SHOT_TYPE_PRESET_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
        </select>
      </label>
      <label className="block">
        <span className={labelClassName}>Lens</span>
        <select aria-label="Lens" value={choice.lensId || 'auto'} onChange={(event) => set('lensId', event.target.value)} className={`${noDrag}${selectClassName}`}>
          {LENS_PRESET_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
        </select>
      </label>
      {movementSelect('movementId', 'Camera movement')}
      {choice.movementId && choice.movementId !== 'none' ? movementSelect('movement2Id', 'Then (second movement)') : null}
      {notes.length > 0 ? <ul className="list-disc pl-5 text-xs text-fg-muted" role="status">{notes.map((note) => <li key={note}>{note}</li>)}</ul> : null}
    </div>
  );
};

export default CameraChoiceSelects;
