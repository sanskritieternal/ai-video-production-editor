// The Voice page's list of voice models: what each can do, in which languages, under which licence, and what it needs.
// It only SHOWS the list for now. Nothing is downloaded or run here; adding models comes later.
import React, { useMemo, useState } from 'react';
import {
  COMMERCIAL_LABELS, CORE_LANGUAGE_LABELS, VOICE_MODELS, VOICE_MODELS_CHECKED, VOICE_MODEL_TASK_LABELS, filterVoiceModels,
  type CommercialUse, type CoreLanguage, type VoiceModelTask,
} from '../services/voiceModels';
import { localModelsBridge } from '../services/localModelService';
import { loadVoiceModelsFolder, saveVoiceModelsFolder } from '../services/voiceStudio';
import { notify } from '../services/appDialogs';

const CHIP: Record<CommercialUse, string> = {
  yes: 'bg-success/15 text-success',
  conditional: 'bg-warn/15 text-warn',
  no: 'bg-danger/15 text-danger',
};

const VoiceModelsPanel: React.FC = () => {
  const [use, setUse] = useState<'all' | 'commercial' | 'allowed'>('all');
  const [task, setTask] = useState<VoiceModelTask | 'all'>('all');
  const [language, setLanguage] = useState<CoreLanguage | 'all'>('all');
  const [small, setSmall] = useState(false);
  const [query, setQuery] = useState('');
  const [folder, setFolder] = useState(() => loadVoiceModelsFolder());

  const models = useMemo(() => filterVoiceModels({ use, task, language: language === 'all' ? undefined : language, fitsGb: small ? 4 : undefined, query }), [use, task, language, small, query]);

  const changeFolder = (value: string) => { setFolder(value); saveVoiceModelsFolder(value); };
  const chooseFolder = async () => {
    const bridge = localModelsBridge();
    if (!bridge) { notify('Choosing a folder needs the desktop app. You can type the path instead.', { tone: 'info' }); return; }
    const picked = await bridge.pickFolder({ title: 'Where should voice models be kept?' }).catch(() => undefined);
    if (picked && !picked.canceled && picked.path) changeFolder(picked.path);
  };

  return (
    <details className="rounded-lg border border-fg/10 p-2 text-xs" data-testid="voice-models-panel">
      <summary className="cursor-pointer text-fg-muted">Voice models and their licences ({VOICE_MODELS.length})</summary>
      <div className="mt-2 flex flex-col gap-2">
        <p className="text-[11px] text-fg-subtle">
          These are models you can add later, with their licences as the projects stated them on {VOICE_MODELS_CHECKED}. Nothing is downloaded or run yet, and none has been tried here. Read a model's own page before using it for client work.
        </p>
        <label className="flex flex-col gap-0.5 text-[11px] text-fg-muted">Models folder <span className="text-fg-subtle">(where they will be kept; not used yet)</span>
          <div className="flex gap-1">
            <input className="app-input app-input--compact flex-1 text-xs" placeholder="e.g. F:\voice-models" value={folder} onChange={(event) => changeFolder(event.target.value)} aria-label="Voice models folder" spellCheck={false} />
            <button type="button" className="app-button app-secondary text-[11px]" onClick={() => void chooseFolder()}>Choose…</button>
          </div>
        </label>
        <div className="grid grid-cols-2 gap-1">
          <select className="app-select app-select--compact text-[11px]" value={use} onChange={(event) => setUse(event.target.value as typeof use)} aria-label="Licence filter">
            <option value="all">Any licence</option>
            <option value="commercial">Commercial use OK</option>
            <option value="allowed">Commercial, or with conditions</option>
          </select>
          <select className="app-select app-select--compact text-[11px]" value={task} onChange={(event) => setTask(event.target.value as typeof task)} aria-label="Task filter">
            <option value="all">Any task</option>
            {(Object.keys(VOICE_MODEL_TASK_LABELS) as VoiceModelTask[]).map((entry) => <option key={entry} value={entry}>{VOICE_MODEL_TASK_LABELS[entry]}</option>)}
          </select>
          <select className="app-select app-select--compact text-[11px]" value={language} onChange={(event) => setLanguage(event.target.value as typeof language)} aria-label="Language filter">
            <option value="all">Any language</option>
            {(Object.keys(CORE_LANGUAGE_LABELS) as CoreLanguage[]).map((entry) => <option key={entry} value={entry}>{CORE_LANGUAGE_LABELS[entry]}</option>)}
          </select>
          <label className="flex items-center gap-1 text-[11px] text-fg-muted">
            <input type="checkbox" checked={small} onChange={(event) => setSmall(event.target.checked)} aria-label="Needs 4 GB of video memory or less" title="By the projects' own estimate, often measured on a bigger card" /> Needs 4 GB or less
          </label>
        </div>
        <input className="app-input app-input--compact text-xs" placeholder="Search models" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search voice models" />
        <ul className="flex max-h-[340px] flex-col gap-1 overflow-y-auto pr-1" data-testid="voice-model-list">
          {!models.length && <li className="p-2 text-fg-muted">No model matches these filters.</li>}
          {models.map((model) => (
            <li key={model.id} className="rounded-lg border border-fg/10 bg-card p-2" data-testid="voice-model">
              <div className="flex items-start gap-2">
                <strong className="min-w-0 flex-1 break-words text-[11px]">{model.name}</strong>
                <span className={`shrink-0 rounded px-1 text-[10px] ${CHIP[model.commercial]}`} data-testid="voice-model-use">{COMMERCIAL_LABELS[model.commercial]}</span>
              </div>
              <div className="mt-0.5 text-[10px] text-fg-subtle">{model.tasks.map((entry) => VOICE_MODEL_TASK_LABELS[entry]).join(' · ')}</div>
              <div className="mt-1 text-[10px] text-fg-muted">{model.languages}</div>
              <div className="text-[10px] text-fg-muted">{model.hardware}</div>
              <div className="text-[10px] text-fg-subtle">Licence: {model.licence}</div>
              {model.note && <div className="mt-0.5 text-[10px] text-fg-muted">{model.note}</div>}
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
};

export default VoiceModelsPanel;
