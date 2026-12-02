// Promo templates (APP-156, slice B2): what a template file must look like. A template is a JSON file in src/promo/templates/; this checks one and says,
// for every mistake, where it is ("scenes[1].layers[0].x") and what is wrong, so a person adding a template without code can fix it in one go.
import type { PromoAspect, PromoCategory, PromoFieldKind, PromoTemplate } from './promoTypes.ts';
import { captionEdgePercent, MIN_CAPTION_EDGE_PERCENT } from './promoCaptions.ts';

const CAPTION_POSITIONS = ['top', 'middle', 'bottom'];

export const PROMO_CATEGORIES: PromoCategory[] = ['agency', 'business', 'ecommerce', 'apps', 'personal', 'saas'];
export const PROMO_ASPECTS: PromoAspect[] = ['9:16', '16:9'];
export const PROMO_FIELD_KINDS: PromoFieldKind[] = ['text', 'longtext', 'color', 'image', 'price', 'list'];
const WEIGHTS = [400, 600, 700, 800];
const ALIGNS = ['left', 'center', 'right'];
const VALIGNS = ['top', 'middle', 'bottom'];

/** The longest a promo can be; the plan's longest example is 44 s. */
export const PROMO_MAX_SECONDS = 90;

export type PromoProblem = { path: string; message: string };

const FIELD_REF = /\{\{\s*([A-Za-z0-9_-]+)\s*\}\}/g;
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/** A colour a template may hold: #rgb, #rrggbb or #rrggbbaa. Names and functions are not accepted, so a colour is the same in every renderer. */
export const isColour = (value: unknown): value is string => typeof value === 'string' && HEX.test(value.trim());

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const refsIn = (text: string): string[] => Array.from(text.matchAll(FIELD_REF), (match) => match[1]);

type Check = { problems: PromoProblem[]; fields: Map<string, PromoFieldKind> };

const add = (check: Check, path: string, message: string) => { check.problems.push({ path, message }); };

/** A colour is a literal colour, or one {{field}} that is a colour field. */
const checkColourValue = (check: Check, path: string, value: unknown) => {
  if (typeof value !== 'string' || !value.trim()) return add(check, path, 'needs a colour such as #1B2430, or {{field}} of a colour field');
  const refs = refsIn(value);
  if (refs.length === 0) { if (!isColour(value)) add(check, path, `"${value}" is not a colour; write it as #rgb, #rrggbb or #rrggbbaa`); return; }
  if (refs.length > 1 || value.trim().replace(FIELD_REF, '') !== '') return add(check, path, 'a colour is one colour or one {{field}}, not a mix');
  const kind = check.fields.get(refs[0]);
  if (!kind) add(check, path, `uses {{${refs[0]}}} but the template has no field "${refs[0]}"`);
  else if (kind !== 'color') add(check, path, `uses {{${refs[0]}}}, which is a ${kind} field, not a colour field`);
};

const checkNumber = (check: Check, path: string, value: unknown, min: number, max: number, what: string, minExclusive = false) => {
  if (!isNumber(value)) return add(check, path, `${what} must be a number`);
  if (minExclusive ? value <= min : value < min) add(check, path, `${what} must be ${minExclusive ? 'more than' : 'at least'} ${min}`);
  else if (value > max) add(check, path, `${what} must be at most ${max}`);
};

const checkAnimation = (check: Check, path: string, value: unknown, sceneLength: number) => {
  if (value === undefined) return;
  if (!isObject(value) || value.type !== 'fade') return add(check, path, 'the only animation so far is {"type":"fade","enter":seconds,"exit":seconds}');
  for (const key of ['enter', 'exit'] as const) {
    if (value[key] === undefined) continue;
    if (!isNumber(value[key]) || (value[key] as number) < 0) add(check, `${path}.${key}`, `${key} must be a number of seconds, 0 or more`);
    else if ((value[key] as number) > sceneLength) add(check, `${path}.${key}`, `${key} is longer than the scene (${sceneLength} s)`);
  }
};

const checkLayer = (check: Check, path: string, layer: unknown, sceneLength: number) => {
  if (!isObject(layer)) return add(check, path, 'a layer must be an object');
  if (layer.kind !== 'text' && layer.kind !== 'shape' && layer.kind !== 'image') return add(check, `${path}.kind`, 'kind must be "text", "shape" or "image"');
  for (const key of ['x', 'y'] as const) checkNumber(check, `${path}.${key}`, layer[key], 0, 100, `${key} (percent of the picture)`);
  for (const key of ['w', 'h'] as const) checkNumber(check, `${path}.${key}`, layer[key], 0, 100, `${key} (percent of the picture)`, true);
  if (isNumber(layer.x) && isNumber(layer.w) && layer.x + layer.w > 100.001) add(check, `${path}.w`, 'the layer runs past the right edge (x + w is more than 100)');
  if (isNumber(layer.y) && isNumber(layer.h) && layer.y + layer.h > 100.001) add(check, `${path}.h`, 'the layer runs past the bottom edge (y + h is more than 100)');
  checkAnimation(check, `${path}.animation`, layer.animation, sceneLength);
  if (layer.kind === 'image') {
    const refs = typeof layer.src === 'string' ? refsIn(layer.src) : [];
    if (typeof layer.src !== 'string' || refs.length !== 1 || layer.src.trim().replace(FIELD_REF, '') !== '') add(check, `${path}.src`, 'src must be one {{field}} of an image field');
    else if (!check.fields.has(refs[0])) add(check, `${path}.src`, `uses {{${refs[0]}}} but the template has no field "${refs[0]}"`);
    else if (check.fields.get(refs[0]) !== 'image') add(check, `${path}.src`, `uses {{${refs[0]}}}, which is a ${check.fields.get(refs[0])} field, not an image field`);
    if (layer.fit !== undefined && layer.fit !== 'cover' && layer.fit !== 'contain') add(check, `${path}.fit`, 'fit must be cover or contain');
    if (layer.radius !== undefined) checkNumber(check, `${path}.radius`, layer.radius, 0, 50, 'radius');
    return;
  }
  checkColourValue(check, `${path}.color`, layer.color);
  if (layer.kind === 'shape') {
    if (layer.radius !== undefined) checkNumber(check, `${path}.radius`, layer.radius, 0, 50, 'radius');
    return;
  }
  if (typeof layer.text !== 'string' || !layer.text.trim()) add(check, `${path}.text`, 'a text layer needs text');
  else {
    for (const id of refsIn(layer.text)) {
      const kind = check.fields.get(id);
      if (!kind) add(check, `${path}.text`, `uses {{${id}}} but the template has no field "${id}"`);
      else if (kind === 'color' || kind === 'image') add(check, `${path}.text`, `uses {{${id}}}, which is a ${kind} field and cannot be written as text`);
    }
  }
  checkNumber(check, `${path}.size`, layer.size, 0, 50, 'size (percent of the shorter side)', true);
  if (layer.weight !== undefined && !WEIGHTS.includes(layer.weight as number)) add(check, `${path}.weight`, `weight must be one of ${WEIGHTS.join(', ')}`);
  if (layer.align !== undefined && !ALIGNS.includes(layer.align as string)) add(check, `${path}.align`, `align must be one of ${ALIGNS.join(', ')}`);
  if (layer.valign !== undefined && !VALIGNS.includes(layer.valign as string)) add(check, `${path}.valign`, `valign must be one of ${VALIGNS.join(', ')}`);
  if (layer.lineHeight !== undefined) checkNumber(check, `${path}.lineHeight`, layer.lineHeight, 0.8, 3, 'lineHeight');
};

/** `captions` says where burned-in captions go: a position and, for the top or the bottom, how far to move it from the Reel Maker's place. */
const checkCaptions = (check: Check, path: string, value: unknown, aspect: unknown) => {
  if (!isObject(value)) return add(check, path, 'captions must be an object such as { "position": "bottom", "offset": -17 }');
  if (!CAPTION_POSITIONS.includes(value.position as string)) return add(check, `${path}.position`, `position must be one of ${CAPTION_POSITIONS.join(', ')}`);
  if (value.offset === undefined) return;
  if (!isNumber(value.offset)) return add(check, `${path}.offset`, 'offset must be a number: percent of the picture height, more than 0 moves the captions towards the centre');
  if (value.position === 'middle') return add(check, `${path}.offset`, 'a caption in the middle has no edge to move from, so it takes no offset');
  checkNumber(check, `${path}.offset`, value.offset, -20, 40, 'offset');
  if (PROMO_ASPECTS.includes(aspect as PromoAspect)) {
    const edge = captionEdgePercent(aspect as PromoAspect, { position: value.position as 'top' | 'bottom', offset: value.offset });
    if (edge < MIN_CAPTION_EDGE_PERCENT) add(check, `${path}.offset`, `this puts the captions ${edge.toFixed(1)}% from the edge of the picture; keep them at least ${MIN_CAPTION_EDGE_PERCENT}% away`);
  }
};

/** Checks one template. Every mistake is reported, not only the first. */
export const validatePromoTemplate = (data: unknown): { ok: true; template: PromoTemplate; problems: [] } | { ok: false; problems: PromoProblem[] } => {
  const check: Check = { problems: [], fields: new Map() };
  if (!isObject(data)) return { ok: false, problems: [{ path: '', message: 'a template must be a JSON object' }] };
  if (typeof data.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.id)) add(check, 'id', 'id must be lower-case letters, digits and single dashes, such as product-drop');
  if (typeof data.name !== 'string' || !data.name.trim()) add(check, 'name', 'name is required');
  if (!PROMO_CATEGORIES.includes(data.category as PromoCategory)) add(check, 'category', `category must be one of ${PROMO_CATEGORIES.join(', ')}`);
  if (!PROMO_ASPECTS.includes(data.aspect as PromoAspect)) add(check, 'aspect', `aspect must be one of ${PROMO_ASPECTS.join(', ')}`);
  checkNumber(check, 'durationSec', data.durationSec, 1, PROMO_MAX_SECONDS, 'durationSec');
  if (data.summary !== undefined && (typeof data.summary !== 'string' || data.summary.length > 140)) add(check, 'summary', 'summary is one line of text, at most 140 characters');
  if (data.captions !== undefined) checkCaptions(check, 'captions', data.captions, data.aspect);

  if (!Array.isArray(data.fields)) add(check, 'fields', 'fields must be a list (it may be empty)');
  else data.fields.forEach((field, i) => {
    const path = `fields[${i}]`;
    if (!isObject(field)) return add(check, path, 'a field must be an object');
    if (typeof field.id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(field.id)) add(check, `${path}.id`, 'id may hold letters, digits, _ and - only');
    else if (check.fields.has(field.id)) add(check, `${path}.id`, `two fields are called "${field.id}"`);
    if (!PROMO_FIELD_KINDS.includes(field.kind as PromoFieldKind)) add(check, `${path}.kind`, `kind must be one of ${PROMO_FIELD_KINDS.join(', ')}`);
    if (typeof field.label !== 'string' || !field.label.trim()) add(check, `${path}.label`, 'label is required: it is what the form shows');
    if (field.example !== undefined && typeof field.example !== 'string') add(check, `${path}.example`, 'example must be text');
    if (field.kind === 'color' && typeof field.example === 'string' && field.example && !isColour(field.example)) add(check, `${path}.example`, `"${field.example}" is not a colour`);
    if (typeof field.id === 'string' && PROMO_FIELD_KINDS.includes(field.kind as PromoFieldKind) && !check.fields.has(field.id)) check.fields.set(field.id, field.kind as PromoFieldKind);
  });

  checkColourValue(check, 'background', data.background);

  const duration = isNumber(data.durationSec) ? data.durationSec : Infinity;
  if (!Array.isArray(data.scenes) || data.scenes.length === 0) add(check, 'scenes', 'a template needs at least one scene');
  else data.scenes.forEach((scene, i) => {
    const path = `scenes[${i}]`;
    if (!isObject(scene)) return add(check, path, 'a scene must be an object');
    const startOk = isNumber(scene.start) && scene.start >= 0;
    const endOk = isNumber(scene.end);
    if (!startOk) add(check, `${path}.start`, 'start must be a number of seconds, 0 or more');
    if (!endOk) add(check, `${path}.end`, 'end must be a number of seconds');
    if (startOk && endOk && (scene.end as number) <= (scene.start as number)) add(check, `${path}.end`, 'end must be after start');
    else if (endOk && (scene.end as number) > duration) add(check, `${path}.end`, `the scene ends after the template does (${data.durationSec} s)`);
    if (scene.background !== undefined) checkColourValue(check, `${path}.background`, scene.background);
    if (!Array.isArray(scene.layers)) return add(check, `${path}.layers`, 'layers must be a list');
    const length = startOk && endOk ? (scene.end as number) - (scene.start as number) : Infinity;
    scene.layers.forEach((layer, k) => checkLayer(check, `${path}.layers[${k}]`, layer, length));
  });

  // The video has to be filled: every moment from 0 to the end belongs to some scene.
  if (check.problems.length === 0) {
    const scenes = (data.scenes as Array<{ start: number; end: number }>).slice().sort((a, b) => a.start - b.start);
    let covered = 0;
    for (const scene of scenes) {
      if (scene.start > covered + 0.001) { add(check, 'scenes', `no scene covers ${covered.toFixed(1)} s to ${scene.start.toFixed(1)} s, so the video would show only the background there`); covered = Math.max(covered, scene.end); continue; }
      covered = Math.max(covered, scene.end);
    }
    if (covered < duration - 0.001) add(check, 'scenes', `no scene covers ${covered.toFixed(1)} s to ${duration.toFixed(1)} s, so the video would show only the background there`);
  }

  if (check.problems.length > 0) return { ok: false, problems: check.problems };
  return { ok: true, template: data as unknown as PromoTemplate, problems: [] };
};
