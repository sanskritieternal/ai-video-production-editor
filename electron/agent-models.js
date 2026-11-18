/**
 * Model choice for local agents (Claude Code, Codex) over ACP.
 *
 * An agent's session reports its settings as `configOptions`; the one for the model carries the
 * models this login can use. The editor asks for a model by a short name ("opus", "sonnet") or
 * by an exact id, and this maps that request onto one of the reported values.
 */

/** Flatten an option's choices: ACP allows a flat list or groups of choices. */
const flattenChoices = (options) => {
  const out = [];
  for (const entry of Array.isArray(options) ? options : []) {
    if (!entry || typeof entry !== 'object') continue;
    if (Array.isArray(entry.options)) out.push(...flattenChoices(entry.options));
    else if (typeof entry.value === 'string') out.push({ value: entry.value, name: typeof entry.name === 'string' ? entry.name : entry.value });
  }
  return out;
};

/** The model setting of a session: `{ configId, current, models: [{ value, name }] }`, or null. */
const readModelOption = (configOptions) => {
  const list = Array.isArray(configOptions) ? configOptions : [];
  const option = list.find((entry) => entry && entry.category === 'model') || list.find((entry) => entry && entry.id === 'model');
  if (!option || typeof option.id !== 'string') return null;
  const models = flattenChoices(option.options);
  if (models.length === 0) return null;
  return { configId: option.id, current: typeof option.currentValue === 'string' ? option.currentValue : null, models };
};

const fold = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/**
 * The reported value for what was asked: an exact value or name first, then a loose match
 * ("opus" finds "Opus 4.x" / "claude-opus-…"). `null` when nothing fits.
 */
const matchModel = (models, wanted) => {
  const asked = String(wanted || '').trim();
  if (!asked) return null;
  const exact = models.find((model) => model.value === asked || model.name === asked);
  if (exact) return exact.value;
  const folded = fold(asked);
  if (!folded) return null;
  const same = models.find((model) => fold(model.value) === folded || fold(model.name) === folded);
  if (same) return same.value;
  const partial = models.filter((model) => fold(model.value).includes(folded) || fold(model.name).includes(folded));
  return partial.length ? partial[0].value : null;
};

module.exports = { flattenChoices, readModelOption, matchModel };
