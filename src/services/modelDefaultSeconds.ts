/**
 * The seconds the user chose as their own default for one video model (APP-933).
 * Kept on this computer, not in a project, so it follows the model into every project.
 */
const KEY = 'ai-video.filming.modelDefaultSeconds';

type Store = Record<string, number>;

const read = (): Store => {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Store : {};
  } catch {
    return {};
  }
};

export const getModelDefaultSeconds = (modelId: string): number | null => {
  const value = read()[modelId];
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
};

/** Pass null to forget the user's default for that model. */
export const setModelDefaultSeconds = (modelId: string, seconds: number | null): void => {
  const store = read();
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) delete store[modelId];
  else store[modelId] = seconds;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(store));
  } catch { /* storage full or blocked: the default just is not remembered */ }
};
