// Cleans an SVG that came from outside (a model's answer) before the app stores or shows it (plan 69, APP-580).
//
// The app shows an SVG only through <img>, which already blocks scripts, but the file is also saved to the library and can be opened
// anywhere, so it is rebuilt from an allow-list: only drawing elements stay, and no event attribute, outside address, script,
// foreignObject, style sheet, animation or embedded picture survives. A document type declaration is refused (entity tricks).
// This is a small tokenizer, not a full XML parser; anything it does not understand is dropped, never passed on.

export const MAX_SVG_BYTES = 5 * 1024 * 1024;

export type SvgCleanResult = { ok: true; svg: string } | { ok: false; reason: string };

const ALLOWED = new Set([
  'svg', 'g', 'defs', 'symbol', 'use', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
  'text', 'tspan', 'title', 'desc', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask', 'pattern', 'marker', 'filter',
]);
// Elements removed together with everything inside them.
const DROP_WITH_CONTENT = new Set([
  'script', 'style', 'foreignobject', 'iframe', 'object', 'embed', 'audio', 'video', 'canvas', 'image', 'feimage',
  'set', 'animate', 'animatetransform', 'animatemotion', 'animatecolor', 'discard', 'handler', 'listener', 'metadata', 'switch',
]);
const TEXT_PARENTS = new Set(['text', 'tspan', 'title', 'desc']);

const TOKEN = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<!(?!--)[^>]*>|<(\/?)([A-Za-z][\w:.-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
const ATTRIBUTE = /([^\s=\/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
const SAFE_ENTITY = /^&(?:amp|lt|gt|quot|apos);/;

const urlsStayInside = (value: string) => {
  const found = value.match(/url\s*\(/gi);
  if (!found) return true;
  const proper = [...value.matchAll(/url\(\s*(['"]?)\s*#[^)'"]*\1\s*\)/gi)];
  return proper.length === found.length;
};

const keepAttribute = (name: string, value: string): boolean => {
  const lower = name.toLowerCase();
  if (lower.startsWith('on')) return false;
  if (!/^[A-Za-z_][\w:.-]*$/.test(name)) return false;
  if (/&#|&(?!amp;|lt;|gt;|quot;|apos;)/i.test(value)) return false; // character references can spell out url( or javascript:
  if (lower === 'href' || lower === 'xlink:href') return value.trim().startsWith('#');
  if (lower === 'src' || lower === 'formaction' || lower === 'action' || lower === 'target') return false;
  if (/javascript:|vbscript:|data:|expression\s*\(|@import|behavior\s*:|-moz-binding/i.test(value)) return false;
  if (lower === 'style' && value.includes('\\')) return false; // css escapes can spell out url(
  return urlsStayInside(value);
};

const cleanAttributes = (raw: string): string => {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const match of raw.matchAll(ATTRIBUTE)) {
    const name = match[1];
    if (name === '/') continue;
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    if (!keepAttribute(name, value)) continue;
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push(`${name}="${value.replace(/"/g, '&quot;').replace(/</g, '&lt;')}"`);
  }
  return out.length ? ` ${out.join(' ')}` : '';
};

const cleanText = (text: string): string =>
  text
    .replace(/[<>]/g, '')
    .replace(/&(?![a-z]+;|#)/gi, '&amp;')
    .replace(/&[a-z#0-9]*;?/gi, (entity) => (SAFE_ENTITY.test(entity) ? entity : ''));

export const sanitizeSvg = (input: string): SvgCleanResult => {
  const text = typeof input === 'string' ? input : '';
  if (!text.trim()) return { ok: false, reason: 'The answer was empty, so there is no SVG to save.' };
  if (text.length > MAX_SVG_BYTES) return { ok: false, reason: 'The SVG is larger than 5 MB, so it was not saved.' };
  if (/<!\s*(DOCTYPE|ENTITY|ELEMENT|ATTLIST)/i.test(text)) return { ok: false, reason: 'The file has a document type declaration, which is not allowed in a saved SVG.' };

  const out: string[] = [];
  const stack: Array<{ name: string; lower: string; kept: boolean }> = [];
  let skip: { lower: string; depth: number } | null = null;
  let rootSeen = false;
  let rootClosed = false;
  let last = 0;

  const nearestKept = () => { for (let i = stack.length - 1; i >= 0; i--) if (stack[i].kept) return stack[i]; return null; };
  const emitText = (chunk: string) => {
    if (skip || rootClosed || !chunk) return;
    const parent = nearestKept();
    if (parent && TEXT_PARENTS.has(parent.lower)) out.push(cleanText(chunk));
  };

  for (const match of text.matchAll(TOKEN)) {
    emitText(text.slice(last, match.index));
    last = (match.index ?? 0) + match[0].length;
    const [, slash, name, rest] = match;
    if (!name) continue; // comment, xml line, CDATA
    if (rootClosed) continue;
    const lower = name.toLowerCase();
    const closing = slash === '/';
    const selfClosing = !closing && /\/\s*$/.test(rest ?? '');

    if (skip) {
      if (lower === skip.lower && !selfClosing) skip.depth += closing ? -1 : 1;
      if (skip.depth <= 0) skip = null;
      continue;
    }
    if (closing) {
      let index = -1;
      for (let i = stack.length - 1; i >= 0; i--) if (stack[i].lower === lower) { index = i; break; }
      if (index < 0) continue;
      while (stack.length > index) {
        const top = stack.pop()!;
        if (top.kept) out.push(`</${top.name}>`);
      }
      if (rootSeen && stack.length === 0) rootClosed = true;
      continue;
    }
    if (DROP_WITH_CONTENT.has(lower)) {
      if (!selfClosing) skip = { lower, depth: 1 };
      continue;
    }
    const kept = ALLOWED.has(lower) || (lower.startsWith('fe') && lower !== 'feimage');
    if (!rootSeen) {
      if (lower !== 'svg') return { ok: false, reason: 'The answer is not an SVG file (it does not start with an svg element).' };
      rootSeen = true;
    }
    if (!kept) {
      if (!selfClosing) stack.push({ name, lower, kept: false });
      continue;
    }
    let attrs = cleanAttributes(rest ?? '');
    if (lower === 'svg' && stack.length === 0 && !/\sxmlns="/.test(attrs)) attrs = ` xmlns="http://www.w3.org/2000/svg"${attrs}`;
    if (selfClosing) {
      out.push(`<${name}${attrs}/>`);
    } else {
      out.push(`<${name}${attrs}>`);
      stack.push({ name, lower, kept: true });
    }
  }
  emitText(text.slice(last));
  if (!rootSeen) return { ok: false, reason: 'The answer is not an SVG file (no svg element was found).' };
  while (stack.length) {
    const top = stack.pop()!;
    if (top.kept) out.push(`</${top.name}>`);
  }
  const svg = out.join('');
  if (svg.length > MAX_SVG_BYTES) return { ok: false, reason: 'The SVG is larger than 5 MB, so it was not saved.' };
  return { ok: true, svg };
};
