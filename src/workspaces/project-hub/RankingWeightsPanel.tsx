// The ranking weights and thresholds of the Ranking model (APP-502). Saved for every project, read each time a shot is ranked.
import React, { useState } from 'react';
import { RANKING_CONFIG_LIMITS, readRankingConfig, resetRankingConfig, writeRankingConfig } from '../../services/rankingConfig';
import { DEFAULT_RANKING_CONFIG, type RankingConfig } from '../../services/referenceRanking';

type FieldProps = {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
};

const Field: React.FC<FieldProps> = ({ label, hint, value, min, max, step, onChange }) => (
  <label className="flex flex-col gap-1 text-xs text-fg" title={hint}>
    <span className="font-semibold">{label}</span>
    <input
      type="number"
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={(event) => onChange(Number(event.target.value))}
      className="w-24 rounded-md border border-line bg-panel px-2 py-1 text-xs text-fg"
    />
    <span className="text-[10px] text-fg-muted">{hint}</span>
  </label>
);

const RankingWeightsPanel: React.FC = () => {
  const [config, setConfig] = useState<RankingConfig>(() => readRankingConfig());
  const { weight, minScore, maxResults, candidateLimit } = RANKING_CONFIG_LIMITS;
  const save = (next: RankingConfig) => setConfig(writeRankingConfig(next));
  const isDefault = JSON.stringify(config) === JSON.stringify(DEFAULT_RANKING_CONFIG);

  return (
    <details className="rounded-lg border border-line bg-card p-1.5">
      <summary className="cursor-pointer text-xs font-bold text-fg">
        Ranking weights <span className="font-normal text-fg-muted">{isDefault ? 'default' : 'changed'}</span>
      </summary>
      <div className="mt-2 flex flex-col gap-3 p-1">
        <p className="text-[10px] text-fg-muted">
          A reference's final score is the model's score times its weight, plus points for its approval (draft 0, approved 4, locked 6) and for its priority (3 for each step from the default of 3), each times its weight. It is kept between 0 and 100. These apply to all projects.
        </p>
        <div className="flex flex-wrap gap-4">
          <Field label="Model score weight" hint="How much the model's own score counts." value={config.weights.model} {...weight} onChange={(value) => save({ ...config, weights: { ...config.weights, model: value } })} />
          <Field label="Approval weight" hint="0 ignores approved and locked." value={config.weights.approval} {...weight} onChange={(value) => save({ ...config, weights: { ...config.weights, approval: value } })} />
          <Field label="Priority weight" hint="0 ignores the 1 to 5 priority." value={config.weights.priority} {...weight} onChange={(value) => save({ ...config, weights: { ...config.weights, priority: value } })} />
          <Field label="Minimum score" hint="Lower references are left out." value={config.minScore} {...minScore} onChange={(value) => save({ ...config, minScore: value })} />
          <Field label="Most references per shot" hint="The list is cut here." value={config.maxResults} {...maxResults} onChange={(value) => save({ ...config, maxResults: value })} />
          <Field label="Narrow the library above" hint="With more pictures than this, Gemini embeddings and name matches narrow the list first." value={config.candidateLimit} {...candidateLimit} onChange={(value) => save({ ...config, candidateLimit: value })} />
        </div>
        <div>
          <button
            type="button"
            disabled={isDefault}
            onClick={() => setConfig(resetRankingConfig())}
            className="rounded-md border border-line px-3 py-1 text-xs font-semibold text-fg disabled:opacity-50"
          >
            Back to defaults
          </button>
        </div>
      </div>
    </details>
  );
};

export default RankingWeightsPanel;
