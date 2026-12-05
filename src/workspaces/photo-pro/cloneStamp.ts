/**
 * Clone stamp rules (pure): where a stroke samples from ("aligned") and which
 * layers it samples ("sample all layers").
 */
import type { Layer } from './layers.ts';
import type { Point } from './selection.ts';

/**
 * Offset from the sample point to the painted point for a new stroke.
 *
 * Aligned: the first stroke after setting a source fixes the offset, and later
 * strokes keep it, so the source moves along with the brush. Not aligned: every
 * stroke starts sampling at the source point again.
 *
 * `keep` is what to hand back as `kept` for the next stroke.
 */
export function cloneStrokeOffset(source: Point, start: Point, aligned: boolean, kept: Point | null): { offset: Point; keep: Point | null } {
  const fresh = { x: start.x - source.x, y: start.y - source.y };
  if (!aligned) return { offset: fresh, keep: null };
  const offset = kept ?? fresh;
  return { offset, keep: offset };
}

/**
 * The layers "sample all layers" reads: everything, except adjustment layers
 * above the one being painted. Those already act on the painted pixels, and
 * sampling their result would apply them twice.
 */
export function cloneSampleLayers(layers: Layer[], activeLayerId: string | null): Layer[] {
  const active = layers.findIndex((layer) => layer.id === activeLayerId);
  return layers.filter((layer, index) => !(active >= 0 && index > active && layer.kind === 'adjustment'));
}
