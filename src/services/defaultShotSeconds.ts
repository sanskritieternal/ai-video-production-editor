/**
 * The seconds a Filming shot starts with (APP-933). Order of choice:
 *  0. (Applied by the caller) a length planned for that one shot.
 *  1. The model does not take a length (fixed) -> its own fixed length.
 *  2. The user's own default for this model -> the model's option nearest to it.
 *  3. The project format has a planned shot length -> the model's option nearest to it.
 *  4. Otherwise the model's built-in default -> the model's option nearest to it.
 * The user can still pick any other option in the dropdown afterwards.
 */
export interface ShotSecondsConfig {
  supported: boolean;
  options: number[];
  fallback: number;
}

export const closestSeconds = (options: number[], wanted: number): number =>
  options.reduce((best, value) => (Math.abs(value - wanted) < Math.abs(best - wanted) ? value : best), options[0]);

const positive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;

export const defaultShotSeconds = (
  config: ShotSecondsConfig,
  projectSeconds?: number | null,
  modelDefault?: number | null,
  userDefault?: number | null,
): number => {
  if (!config.supported || config.options.length === 0) return config.fallback;
  if (positive(userDefault)) return closestSeconds(config.options, userDefault);
  if (typeof projectSeconds === 'number' && Number.isFinite(projectSeconds) && projectSeconds > 0) {
    return closestSeconds(config.options, projectSeconds);
  }
  const own = typeof modelDefault === 'number' && Number.isFinite(modelDefault) && modelDefault > 0 ? modelDefault : config.fallback;
  return closestSeconds(config.options, own);
};
