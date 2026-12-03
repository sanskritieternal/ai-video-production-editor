import React, { useMemo, useSyncExternalStore } from 'react';
import type { ModelEntryPoint, ModelMediaKind, ModelTask } from '../services/modelCapabilityRegistry';
import { describeOptionHint, getModelPrefsSnapshot, groupModelItems, listModels, subscribeModelPrefs, type ModelListItem } from '../services/modelPrefs';

/** Re-renders when the Models page switches a model on or off. */
export const useModelPrefs = () => useSyncExternalStore(subscribeModelPrefs, getModelPrefsSnapshot, getModelPrefsSnapshot);

type ModelPickerProps = {
  /** Where the choice is stored: decides which id (alias) each option carries. */
  entryPoint: ModelEntryPoint;
  media: ModelMediaKind | readonly ModelMediaKind[];
  task?: ModelTask;
  /** Show only one provider's models (any spelling). */
  provider?: string;
  value: string;
  onChange: (id: string, item: ModelListItem | undefined) => void;
  /** Providers with a saved key or finished setup. Without it every option shows its own requirement. */
  configuredProviders?: ReadonlySet<string>;
  /** Text for the empty choice, for example "Provider preset". Leave out for no empty choice. */
  emptyLabel?: string;
  /** Group options under their provider name. */
  grouped?: boolean;
  className?: string;
  disabled?: boolean;
  id?: string;
  'aria-label'?: string;
  'data-testid'?: string;
};

/**
 * The one model dropdown. It lists the registry's models for an entry point and
 * media kind, groups them by provider, says what each one still needs, hides
 * models switched off on the Models page, and always keeps the current value.
 */
export const ModelPicker: React.FC<ModelPickerProps> = ({
  entryPoint, media, task, provider, value, onChange, configuredProviders, emptyLabel, grouped = true, className, disabled, id,
  'aria-label': ariaLabel, 'data-testid': testId,
}) => {
  const prefs = useModelPrefs();
  const mediaKey = Array.isArray(media) ? media.join(',') : String(media);
  const items = useMemo(
    () => listModels({ entryPoint, media, task, provider, configuredProviders, prefs, keepIds: value ? [value] : [] }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entryPoint, mediaKey, task, provider, configuredProviders, prefs, value],
  );
  const known = items.some((item) => item.id === value);
  const renderOption = (item: ModelListItem) => {
    const hint = describeOptionHint(item);
    return <option key={item.record.key} value={item.id}>{hint ? `${item.label} (${hint})` : item.label}</option>;
  };
  return (
    <select
      id={id}
      className={className}
      value={value}
      disabled={disabled}
      aria-label={ariaLabel}
      data-testid={testId}
      onChange={(event) => onChange(event.target.value, items.find((item) => item.id === event.target.value))}
    >
      {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
      {value && !known && <option value={value}>{value}</option>}
      {grouped
        ? groupModelItems(items).map((group) => <optgroup key={group.providerId} label={group.providerLabel}>{group.items.map(renderOption)}</optgroup>)
        : items.map(renderOption)}
    </select>
  );
};

export default ModelPicker;
