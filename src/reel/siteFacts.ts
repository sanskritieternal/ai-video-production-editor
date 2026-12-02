/**
 * Reel Maker phase 2: reading a product's website. The page is fetched by the app (through the desktop request bridge) and turned into a list of
 * facts the user can read, edit and delete. The ad script may use only the facts that are left, plus the user's own offer text.
 * Pure code (no DOM, no network): the caller passes the HTML in.
 */

export type SiteFactKind = 'title' | 'description' | 'keyword' | 'heading' | 'feature' | 'own';

export type SiteFact = {
  id: string;
  kind: SiteFactKind;
  text: string;
  /**
   * Whether the ad script may use it. The page's title, description and headings start kept; keywords and list items start unkept, because on
   * real sites they are often menus, news items or demo text (checked on three sites, 2026-11-29). The user ticks what is true and useful.
   */
  kept: boolean;
};

export type SiteAssets = {
  /** Brand colour candidates, #RRGGBB, most likely first. */
  colours: string[];
  /** The page's own picture for sharing (og:image), absolute address. */
  imageUrl?: string;
  /** The site's icon or logo address, absolute. */
  logoUrl?: string;
};

export type SiteRead = { url: string; siteName?: string; language?: string; facts: SiteFact[]; assets: SiteAssets };

const MAX_FACT_CHARS = 220;
const MAX_FACTS = { heading: 8, feature: 12, keyword: 10 } as const;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-', hellip: '...', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', copy: '(c)' };
export const decodeEntities = (text: string): string => text
  .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => { try { return String.fromCodePoint(parseInt(hex, 16)); } catch { return ' '; } })
  .replace(/&#(\d+);/g, (_m, dec: string) => { try { return String.fromCodePoint(Number(dec)); } catch { return ' '; } })
  .replace(/&([a-z]+);/gi, (match, name: string) => ENTITIES[name.toLowerCase()] ?? match);

const stripTags = (html: string): string => decodeEntities(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

const cut = (text: string): string => (text.length > MAX_FACT_CHARS ? `${text.slice(0, MAX_FACT_CHARS - 1).trimEnd()}…` : text);

/** Drops what is not page content: scripts, styles, templates, comments, navigation, footers and forms. */
const contentOnly = (html: string): string => html
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<(script|style|noscript|template|svg|nav|footer|form|select|button|iframe)\b[\s\S]*?<\/\1>/gi, ' ');

const attr = (tag: string, name: string): string | undefined => {
  const match = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag);
  const value = match ? (match[2] ?? match[3] ?? match[4]) : undefined;
  return value === undefined ? undefined : decodeEntities(value).trim();
};

const metaContent = (html: string, keys: string[]): string | undefined => {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = (attr(tag, 'name') ?? attr(tag, 'property') ?? '').toLowerCase();
    if (keys.includes(key)) { const content = attr(tag, 'content'); if (content) return content; }
  }
  return undefined;
};

const absolute = (href: string | undefined, base: string): string | undefined => {
  if (!href) return undefined;
  try { const url = new URL(href, base); return /^https?:$/.test(url.protocol) ? url.toString() : undefined; } catch { return undefined; }
};

/** #RGB or #RRGGBB to upper-case #RRGGBB, or undefined. */
export const normaliseHex = (value: string | undefined): string | undefined => {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value ?? '').trim());
  if (!match) return undefined;
  const hex = match[1].length === 3 ? match[1].split('').map((c) => c + c).join('') : match[1];
  return `#${hex.toUpperCase()}`;
};

const isGreyish = (hex: string): boolean => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return Math.max(r, g, b) - Math.min(r, g, b) < 24;
};

/** The colours a page declares: the theme-color meta first, then the most used non-grey hex colours in its inline styles and CSS variables. */
export const pickColours = (html: string): string[] => {
  const out: string[] = [];
  const theme = normaliseHex(metaContent(html, ['theme-color', 'msapplication-tilecolor']));
  if (theme && !isGreyish(theme)) out.push(theme);
  const counts = new Map<string, number>();
  // Styles and inline styles count; script text does not (a colour in a script is usually a chart or a widget, not the brand).
  const withoutScripts = html.replace(/<script\b[\s\S]*?<\/script>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
  for (const match of withoutScripts.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) {
    const hex = normaliseHex(match[0]);
    if (hex && !isGreyish(hex)) counts.set(hex, (counts.get(hex) ?? 0) + 1);
  }
  for (const [hex] of [...counts.entries()].sort((a, b) => b[1] - a[1])) if (!out.includes(hex)) out.push(hex);
  return out.slice(0, 5);
};

let nextId = 0;
const factId = () => { nextId += 1; return `fact-${nextId}`; };

/** Reads a page's own words into facts. Nothing is added that the page does not say. */
export const extractSiteFacts = (html: string, pageUrl: string): SiteRead => {
  const seen = new Set<string>();
  const facts: SiteFact[] = [];
  const add = (kind: SiteFactKind, raw: string | undefined) => {
    const text = cut(stripTags(raw ?? ''));
    const key = text.toLowerCase();
    if (text.length < 3 || seen.has(key)) return;
    seen.add(key);
    facts.push({ id: factId(), kind, text, kept: kind === 'title' || kind === 'description' || kind === 'heading' });
  };

  const titleTag = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const siteName = metaContent(html, ['og:site_name', 'application-name']);
  add('title', metaContent(html, ['og:title']) ?? titleTag);
  add('description', metaContent(html, ['description', 'og:description', 'twitter:description']));
  const keywords = (metaContent(html, ['keywords']) ?? '').split(',').map((k) => k.trim()).filter(Boolean).slice(0, MAX_FACTS.keyword);
  for (const keyword of keywords) add('keyword', keyword);

  const body = contentOnly(html);
  let headings = 0;
  for (const match of body.matchAll(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi)) {
    if (headings >= MAX_FACTS.heading) break;
    const before = facts.length;
    add('heading', match[2]);
    if (facts.length > before) headings += 1;
  }
  let features = 0;
  for (const match of body.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
    if (features >= MAX_FACTS.feature) break;
    const text = stripTags(match[1]);
    // Short list items are menu entries; very long ones are paragraphs. Features are in between.
    if (text.length < 12 || text.length > MAX_FACT_CHARS) continue;
    // News and event lists start with a date.
    if (/^\d{4}\s*-/.test(text)) continue;
    const before = facts.length;
    add('feature', text);
    if (facts.length > before) features += 1;
  }

  const language = (/<html\b[^>]*>/i.exec(html)?.[0] && attr(/<html\b[^>]*>/i.exec(html)![0], 'lang'))?.split('-')[0]?.toLowerCase() || undefined;
  const iconTag = (html.match(/<link\b[^>]*>/gi) ?? []).find((tag) => /\bicon\b/i.test(attr(tag, 'rel') ?? ''));
  return {
    url: pageUrl,
    siteName,
    language,
    facts,
    assets: { colours: pickColours(html), imageUrl: absolute(metaContent(html, ['og:image', 'twitter:image']), pageUrl), logoUrl: absolute(iconTag ? attr(iconTag, 'href') : undefined, pageUrl) },
  };
};

/**
 * Only web addresses a person would type: https, and never the computer itself or a private network (a site that fetches addresses from
 * a page must not be turned into a way to reach local services).
 */
export const checkSiteUrl = (input: string): { ok: true; url: string } | { ok: false; error: string } => {
  const text = String(input ?? '').trim();
  if (!text) return { ok: false, error: 'Paste the address of the website first.' };
  let url: URL;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`); } catch { return { ok: false, error: 'That does not look like a web address.' }; }
  if (url.protocol !== 'https:') return { ok: false, error: 'Only https addresses can be read.' };
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const privateV4 = /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || privateV4 || host.includes(':') || !host.includes('.')) {
    return { ok: false, error: 'Only public websites can be read.' };
  }
  return { ok: true, url: url.toString() };
};

/**
 * A fact the user typed themselves (a site that blocks reading, or something true that the page does not say). It starts ticked, and a new reading
 * of a website keeps it (see keepOwnFacts).
 */
export const ownFact = (text: string): SiteFact | null => {
  const clean = cut(text.replace(/\s+/g, ' ').trim());
  if (clean.length < 3) return null;
  return { id: factId(), kind: 'own', text: clean, kept: true };
};

/** The facts the user typed, which a new reading of a website must not throw away. */
export const keepOwnFacts = (facts: SiteFact[]): SiteFact[] => facts.filter((fact) => fact.kind === 'own');

/** The facts the user kept (ticked), as plain lines for the prompt. */
export const factsForPrompt = (facts: SiteFact[]): string[] => facts.filter((fact) => fact.kept).map((fact) => fact.text.trim()).filter(Boolean);
