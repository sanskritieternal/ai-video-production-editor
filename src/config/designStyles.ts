/**
 * The visual styles of the app, in one place. The Design system page applies them to the running app
 * and scripts/build-style-mockups.mjs draws the HTML samples from the same values, so the two cannot
 * differ. "calm" is the default (owner, 2026-12-13; "vivid" was the default from 2026-12-05); "classic" is the look from before Vivid and adds
 * nothing to the page. No imports here: Node tests and the mockup script read this file directly.
 */

export type StyleThemeTokens = {
  bg: string; panel: string; card: string; inset: string; overlay: string;
  raised: string; raised2: string;
  border: string; borderStrong: string; borderSubtle: string;
  text: string; muted: string; subtle: string;
  accent: string; accentStrong: string;
  action: string; actionHover: string;
  success: string; warm: string; danger: string;
};

export type DesignStyleId = 'classic' | 'vivid' | 'studio' | 'clean' | 'cinema' | 'blocks' | 'playful' | 'calm';

export type DesignStyle = {
  id: DesignStyleId;
  name: string;
  summary: string;
  radius: { sm: string; md: string; lg: string };
  font: string;
  headingFont: string;
  /** Extra rules, each one selector and its block; styleSheet scopes them to the style. */
  rules?: string[];
  /** 'rail' draws the icon rail with a page panel and the card dashboard. */
  layout?: 'rail' | 'single';
  /** Fully rounded buttons and chips. */
  pillButtons?: boolean;
  /** Google Fonts query for the families above that the app does not already load. */
  fontQuery?: string;
  /** One colour per sidebar group (Bold colour blocks); other styles leave this out. */
  groupColours?: string[];
  dark: StyleThemeTokens;
  light: StyleThemeTokens;
};

const SANS = '"Instrument Sans", "Segoe UI", system-ui, sans-serif';

const VIVID_FONT = '"Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
const VIVID_SHADOW = '0 1px 2px rgb(18 22 40 / 0.06), 0 10px 28px rgb(18 22 40 / 0.08)';

export const DESIGN_STYLES: DesignStyle[] = [
  {
    id: 'vivid',
    name: 'Vivid cards',
    summary: 'Colourful and card based: an icon rail, rounded cards with soft shadows, coloured icons and charts on Home.',
    radius: { sm: '0.6rem', md: '0.8rem', lg: '1.25rem' },
    font: VIVID_FONT,
    headingFont: VIVID_FONT,
    fontQuery: 'family=Plus+Jakarta+Sans:wght@400;500;600;700;800',
    layout: 'rail',
    rules: [
      `.app-card { border-radius: 1.25rem; box-shadow: ${VIVID_SHADOW}; }`,
      `.app-panel { border-radius: 1.25rem; box-shadow: ${VIVID_SHADOW}; }`,
      `.rounded-xl.border { box-shadow: ${VIVID_SHADOW}; }`,
      '.app-button { font-weight: 700; }',
      // The working pages: panels become cards, section labels read as headings.
      `.studio-workspace .rounded-xl.border { border-radius: 1.25rem; border-color: transparent; box-shadow: ${VIVID_SHADOW}; }`,
      `.studio-workspace .rounded-2xl.border { border-radius: 1.25rem; border-color: transparent; box-shadow: ${VIVID_SHADOW}; }`,
      '.studio-workspace .rounded-lg.border { border-radius: 0.9rem; }',
      '.studio-workspace .uppercase { text-transform: none; letter-spacing: 0; font-weight: 700; }',
      'h1 { letter-spacing: -0.02em; }',
      'h2 { letter-spacing: -0.015em; }',
    ],
    dark: {
      bg: '#0c0d11', panel: '#14161b', card: '#1a1d24', inset: '#111318', overlay: '#1f222b', raised: '#262a34', raised2: '#343947',
      border: '#2b2f3a', borderStrong: '#40465a', borderSubtle: '#22252e',
      text: '#f3f4f7', muted: '#b3b9c7', subtle: '#8f95a5',
      accent: '#a995ff', accentStrong: '#c4b6ff', action: '#5b3fd0', actionHover: '#4a31b4',
      success: '#55d391', warm: '#f4b948', danger: '#ff8f92',
    },
    light: {
      bg: '#eef0f4', panel: '#ffffff', card: '#ffffff', inset: '#f4f5f8', overlay: '#ffffff', raised: '#eceef3', raised2: '#dfe2ea',
      border: '#e5e7ee', borderStrong: '#cfd3de', borderSubtle: '#eef0f4',
      text: '#15161a', muted: '#4f5461', subtle: '#5f6572',
      accent: '#5b3fd0', accentStrong: '#4a31b4', action: '#17181d', actionHover: '#2c2e37',
      success: '#066a41', warm: '#845000', danger: '#a91d27',
    },
  },
  {
    id: 'calm',
    name: 'Calm single sidebar',
    summary: 'Neutral base, one indigo accent, one sidebar for the whole app; status colours only for status (plan 96).',
    radius: { sm: '8px', md: '12px', lg: '16px' },
    font: SANS,
    headingFont: SANS,
    layout: 'single',
    rules: [
      '.app-card { box-shadow: 0 1px 2px rgb(26 26 42 / 0.08), 0 4px 14px rgb(26 26 42 / 0.05); }',
      '.app-button { font-weight: 600; }',
      'h1 { letter-spacing: -0.02em; }',
    ],
    dark: {
      bg: '#0f0f16', panel: '#171722', card: '#1c1c29', inset: '#12121b', overlay: '#202030', raised: '#25253a', raised2: '#33334b',
      border: '#2a2a3b', borderStrong: '#3a3a50', borderSubtle: '#212131',
      text: '#ececf6', muted: '#a8a8bf', subtle: '#8b8ba3',
      accent: '#8b83ff', accentStrong: '#a29cff', action: '#4f46e5', actionHover: '#4338ca',
      success: '#4cc79a', warm: '#e9b85d', danger: '#ff8a5c',
    },
    light: {
      bg: '#f6f6f9', panel: '#ffffff', card: '#ffffff', inset: '#f0f0f5', overlay: '#ffffff', raised: '#e9e9f0', raised2: '#dcdce6',
      border: '#e4e4ec', borderStrong: '#d3d3df', borderSubtle: '#eeeef4',
      text: '#16161f', muted: '#555568', subtle: '#63637a',
      accent: '#4f46e5', accentStrong: '#4338ca', action: '#4f46e5', actionHover: '#4338ca',
      success: '#0f6e4e', warm: '#8a5200', danger: '#b23a0a',
    },
  },
  {
    id: 'studio',
    name: 'Studio dark',
    summary: 'Neutral near-black, one strong blue, tight and compact, like a pro editing tool.',
    radius: { sm: '0.2rem', md: '0.3rem', lg: '0.4rem' },
    font: '"Inter", "Segoe UI", system-ui, sans-serif',
    headingFont: '"Inter", "Segoe UI", system-ui, sans-serif',
    fontQuery: 'family=Inter:wght@400;500;600;700',
    dark: {
      bg: '#0b0b0c', panel: '#131315', card: '#19191c', inset: '#0f0f11', overlay: '#1d1d21', raised: '#25252a', raised2: '#32323a',
      border: '#2b2b31', borderStrong: '#3d3d46', borderSubtle: '#202025',
      text: '#f2f2f3', muted: '#b4b4bc', subtle: '#8a8a94',
      accent: '#5cb4ff', accentStrong: '#90ccff', action: '#0a66c2', actionHover: '#08549f',
      success: '#4cc38a', warm: '#e5b454', danger: '#ff8f87',
    },
    light: {
      bg: '#ececee', panel: '#f7f7f8', card: '#ffffff', inset: '#e4e4e8', overlay: '#ffffff', raised: '#dedee3', raised2: '#cdcdd4',
      border: '#d3d3da', borderStrong: '#b6b6c0', borderSubtle: '#e1e1e6',
      text: '#16161a', muted: '#4c4c57', subtle: '#63636f',
      accent: '#0a5cad', accentStrong: '#084a8c', action: '#0a66c2', actionHover: '#08549f',
      success: '#046a4a', warm: '#7a4d00', danger: '#a81b12',
    },
  },
  {
    id: 'clean',
    name: 'Clean light-first',
    summary: 'Bright and airy, soft borders, roomy corners; comfortable for long reading and writing.',
    radius: { sm: '0.5rem', md: '0.7rem', lg: '1rem' },
    font: '"Source Sans 3", "Segoe UI", system-ui, sans-serif',
    headingFont: '"Source Sans 3", "Segoe UI", system-ui, sans-serif',
    fontQuery: 'family=Source+Sans+3:wght@400;500;600;700',
    dark: {
      bg: '#14181d', panel: '#1a1f26', card: '#212832', inset: '#161b21', overlay: '#222933', raised: '#2c3541', raised2: '#3a4554',
      border: '#323c49', borderStrong: '#465263', borderSubtle: '#272f39',
      text: '#eef3f8', muted: '#b6c2d0', subtle: '#8e9bab',
      accent: '#5fd4c4', accentStrong: '#93e6da', action: '#0f766e', actionHover: '#0b5f58',
      success: '#5cc99a', warm: '#e2ba6a', danger: '#f79a92',
    },
    light: {
      bg: '#fbfcfd', panel: '#ffffff', card: '#f4f7f9', inset: '#eef3f6', overlay: '#ffffff', raised: '#e6edf1', raised2: '#d5dfe6',
      border: '#e2e9ee', borderStrong: '#c4d0d9', borderSubtle: '#eef2f5',
      text: '#14212b', muted: '#4a5b69', subtle: '#5d6d7b',
      accent: '#0f6f67', accentStrong: '#0b5a53', action: '#0f766e', actionHover: '#0b5f58',
      success: '#04704f', warm: '#845200', danger: '#ad1f16',
    },
  },
  {
    id: 'cinema',
    name: 'Cinematic warm',
    summary: 'Deep warm charcoal, amber accent and serif headings; a film-production feel.',
    radius: { sm: '0.3rem', md: '0.45rem', lg: '0.65rem' },
    font: SANS,
    headingFont: '"Fraunces", Georgia, serif',
    fontQuery: 'family=Fraunces:opsz,wght@9..144,500;9..144,650',
    dark: {
      bg: '#13100e', panel: '#1b1613', card: '#241e19', inset: '#100d0b', overlay: '#261f1a', raised: '#312921', raised2: '#41372c',
      border: '#3a3128', borderStrong: '#54473a', borderSubtle: '#2c251e',
      text: '#f7efe6', muted: '#cdbfae', subtle: '#a3937f',
      accent: '#f0a955', accentStrong: '#f8c47f', action: '#9a4d0b', actionHover: '#7f3f08',
      success: '#7cc496', warm: '#ecc15f', danger: '#f79b8b',
    },
    light: {
      bg: '#f7f2ea', panel: '#fdfaf5', card: '#f1e9dd', inset: '#ece2d3', overlay: '#fdfaf5', raised: '#e5d9c7', raised2: '#d5c5ae',
      border: '#e0d3c0', borderStrong: '#c4b298', borderSubtle: '#ece3d5',
      text: '#2a2018', muted: '#594a3a', subtle: '#6b5b49',
      accent: '#8a4408', accentStrong: '#703706', action: '#9a4d0b', actionHover: '#7f3f08',
      success: '#1d6540', warm: '#764d00', danger: '#a32014',
    },
  },
  {
    id: 'blocks',
    name: 'Bold colour blocks',
    summary: 'High contrast with a colour for each sidebar group, so sections are easy to tell apart.',
    radius: { sm: '0.25rem', md: '0.4rem', lg: '0.55rem' },
    font: '"Space Grotesk", "Segoe UI", system-ui, sans-serif',
    headingFont: '"Space Grotesk", "Segoe UI", system-ui, sans-serif',
    fontQuery: 'family=Space+Grotesk:wght@400;500;600;700',
    groupColours: ['#ff5d8f', '#ffb020', '#2fd180', '#3aa8ff', '#a97bff', '#ff7a45', '#22cfd4'],
    dark: {
      bg: '#0d0d14', panel: '#14141f', card: '#1c1c2a', inset: '#101019', overlay: '#202030', raised: '#2a2a3e', raised2: '#383852',
      border: '#34344a', borderStrong: '#4d4d6b', borderSubtle: '#262636',
      text: '#ffffff', muted: '#c6c6da', subtle: '#9b9bb4',
      accent: '#a99bff', accentStrong: '#c6bcff', action: '#5b34d6', actionHover: '#4a28b5',
      success: '#2fd180', warm: '#ffc247', danger: '#ff8d99',
    },
    light: {
      bg: '#fffdf7', panel: '#ffffff', card: '#f3f1fb', inset: '#edeaf7', overlay: '#ffffff', raised: '#e5e1f3', raised2: '#d3cdea',
      border: '#1d1b2e', borderStrong: '#1d1b2e', borderSubtle: '#d9d5ea',
      text: '#14121f', muted: '#46425c', subtle: '#5b5772',
      accent: '#4c27c4', accentStrong: '#3c1da0', action: '#5b34d6', actionHover: '#4a28b5',
      success: '#036b47', warm: '#7d4a00', danger: '#ad1230',
    },
  },
  {
    id: 'playful',
    name: 'Playful',
    summary: 'Friendly rounded shapes, candy accents and cheerful type; light on its feet.',
    radius: { sm: '0.7rem', md: '0.9rem', lg: '1.4rem' },
    pillButtons: true,
    font: '"Nunito", "Segoe UI", system-ui, sans-serif',
    headingFont: '"Baloo 2", "Nunito", system-ui, sans-serif',
    fontQuery: 'family=Nunito:wght@400;500;600;700;800&family=Baloo+2:wght@600;700',
    dark: {
      bg: '#1a1426', panel: '#221b32', card: '#2c2340', inset: '#171122', overlay: '#2f2644', raised: '#3a2f54', raised2: '#4a3d6a',
      border: '#44385f', borderStrong: '#5f5083', borderSubtle: '#33294a',
      text: '#fbf7ff', muted: '#d3c6ea', subtle: '#ab9cc8',
      accent: '#ff9ecb', accentStrong: '#ffc0dd', action: '#b3246b', actionHover: '#951c58',
      success: '#6ee0b0', warm: '#ffd166', danger: '#ffa0a0',
    },
    light: {
      bg: '#fff7fb', panel: '#ffffff', card: '#fdeef7', inset: '#fbe8f3', overlay: '#ffffff', raised: '#f8dcec', raised2: '#efc6de',
      border: '#f3d3e6', borderStrong: '#dda9c8', borderSubtle: '#f9e4f0',
      text: '#2d1636', muted: '#5f4468', subtle: '#715779',
      accent: '#a51e61', accentStrong: '#87164e', action: '#b3246b', actionHover: '#951c58',
      success: '#04694c', warm: '#7d4c00', danger: '#a81b2b',
    },
  },
];

export const DESIGN_STYLE_STORAGE_KEY = 'ui_style_v1';
/** The look before Vivid: no style sheet at all, the list sidebar and the plain Home. */
export const CLASSIC_DESIGN_STYLE: DesignStyleId = 'classic';
export const DEFAULT_DESIGN_STYLE: DesignStyleId = 'calm';

export const findDesignStyle = (id: string | null | undefined): DesignStyle | undefined =>
  DESIGN_STYLES.find((style) => style.id === id);

/** What a stored choice means: a known style or classic is kept, anything else gets the default. */
export const resolveDesignStyle = (id: string | null | undefined): DesignStyleId =>
  id === CLASSIC_DESIGN_STYLE ? CLASSIC_DESIGN_STYLE : findDesignStyle(id)?.id ?? DEFAULT_DESIGN_STYLE;

export const rgbChannels = (hex: string): string => {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
};

/** The app's own CSS variables for one style and theme. */
export function styleVariables(t: StyleThemeTokens): Record<string, string> {
  const channels = {
    bg: t.bg, panel: t.panel, card: t.card, inset: t.inset, raised: t.raised, 'raised-2': t.raised2,
    line: t.border, 'line-strong': t.borderStrong, fg: t.text, 'fg-muted': t.muted, 'fg-subtle': t.subtle,
    accent: t.accent, 'accent-strong': t.accentStrong, action: t.action, success: t.success, warn: t.warm, danger: t.danger,
  };
  return {
    '--app-bg': t.bg, '--app-panel': t.panel, '--app-card': t.card, '--app-inset': t.inset, '--app-overlay': t.overlay,
    '--app-border': t.border, '--app-border-strong': t.borderStrong, '--app-border-subtle': t.borderSubtle,
    '--app-text': t.text, '--app-muted': t.muted, '--app-text-disabled': t.subtle, '--app-focus-ring': t.accent,
    '--app-accent': t.accent, '--app-accent-strong': t.accentStrong, '--app-action-bg': t.action, '--app-action-hover': t.actionHover,
    '--app-warm': t.warm, '--app-success': t.success, '--app-danger': t.danger,
    '--app-glow': `rgb(${rgbChannels(t.accent)} / 0.18)`,
    '--app-bg-rgb': rgbChannels(t.bg), '--app-panel-rgb': rgbChannels(t.panel), '--app-card-rgb': rgbChannels(t.card),
    '--app-muted-rgb': rgbChannels(t.muted), '--app-accent-rgb': rgbChannels(t.accent), '--app-warm-rgb': rgbChannels(t.warm),
    ...Object.fromEntries(Object.entries(channels).map(([name, hex]) => [`--c-${name}`, rgbChannels(hex)])),
  };
}

const block = (selector: string, values: Record<string, string>) =>
  `${selector} { ${Object.entries(values).map(([k, v]) => `${k}: ${v};`).join(' ')} }`;

type Token = keyof StyleThemeTokens;
const SURFACES: Record<string, Token> = { gap: 'bg', bg: 'bg', panel: 'panel', 'panel-2': 'card', well: 'inset', head: 'card', header: 'card', bar: 'card', field: 'inset', 'field-dim': 'inset', 'field-hover': 'raised', line: 'border', 'line-soft': 'borderSubtle', 'line-strong': 'borderStrong', text: 'text', dim: 'muted', faint: 'muted', accent: 'accent' };

/**
 * The editing pages bring their own variable sets; a style fills them from its tokens. Left alone: the
 * Photo canvas (dark in both themes, with light text) and Sound's accent (it carries dark text).
 */
export const PRO_PAGES: Array<{ root: string; prefix: string; names: string[] }> = [
  { root: '.ppx-root', prefix: 'ppx', names: ['gap', 'panel', 'well', 'head', 'line', 'line-strong', 'text', 'dim', 'accent'] },
  { root: '.cp-root', prefix: 'cp', names: ['gap', 'panel', 'well', 'head', 'line', 'line-strong', 'text', 'dim', 'faint', 'accent'] },
  { root: '.xp-root', prefix: 'xp', names: ['gap', 'panel', 'well', 'head', 'field', 'field-hover', 'line', 'line-strong', 'text', 'dim', 'faint', 'accent'] },
  { root: '.ups-root', prefix: 'ups', names: ['bg', 'panel', 'panel-2', 'well', 'line', 'line-soft', 'text', 'dim', 'faint', 'accent'] },
  { root: '.sdx-root', prefix: 'sdx', names: ['bg', 'panel', 'panel-2', 'header', 'field', 'field-dim', 'field-hover', 'line', 'line-strong', 'text', 'dim', 'faint'] },
  { root: '.psx-root', prefix: 'psx', names: ['bg', 'bar', 'panel', 'panel-2', 'well', 'line', 'line-soft', 'text', 'dim', 'faint', 'accent'] },
  { root: '.snd', prefix: 'snd', names: ['bg', 'panel', 'panel-2', 'line', 'text', 'dim'] },
  { root: '.cutp', prefix: 'cutp', names: ['gap', 'panel', 'well', 'head', 'line', 'line-strong', 'text', 'dim', 'accent'] },
  { root: '.fsh-root', prefix: 'fx', names: ['bg', 'panel', 'panel-2', 'head', 'line', 'line-strong', 'text', 'dim', 'accent'] },
  { root: '.mpx-root', prefix: 'mpx', names: ['gap', 'panel', 'well', 'head', 'line', 'line-strong', 'text', 'dim', 'accent'] },
];

function proPageRules(scope: string, t: StyleThemeTokens): string[] {
  const shared = {
    ...styleVariables(t),
    '--edit-hairline': t.borderSubtle, '--edit-hairline-strong': t.borderStrong, '--edit-surface': t.panel, '--edit-surface-soft': t.card,
    '--edit-control-bg': `rgb(${rgbChannels(t.muted)} / 0.1)`, '--edit-control-hover': `rgb(${rgbChannels(t.muted)} / 0.18)`, '--edit-radius': '0.5rem',
  };
  const pages = PRO_PAGES.map((page) => block(`${scope} ${page.root}`, {
    ...shared,
    ...Object.fromEntries(page.names.map((name) => [`--${page.prefix}-${name}`, t[SURFACES[name]]])),
    ...(page.names.includes('accent') ? { [`--${page.prefix}-accent-rgb`]: rgbChannels(t.accent) } : {}),
  }));
  // The timeline page re-colours itself once more in the dark theme.
  return [...pages, block(`${scope} .edit-workspace.ppx-dark`, shared)];
}

/** Stylesheet for one style: both themes, shape and type. Scoped to body[data-style], so "classic" is untouched. */
export function styleSheet(style: DesignStyle): string {
  const root = `body[data-style="${style.id}"]`;
  const lines = [
    block(`${root}[data-theme="dark"]`, styleVariables(style.dark)),
    block(`${root}[data-theme="light"]`, { ...styleVariables(style.light), 'background-image': 'none' }),
    ...proPageRules(`${root}[data-theme="dark"]`, style.dark),
    ...proPageRules(`${root}[data-theme="light"]`, style.light),
    block(root, { '--radius-sm': style.radius.sm, '--radius-md': style.radius.md, '--radius-lg': style.radius.lg, 'font-family': style.font }),
    `${root} h1, ${root} h2, ${root} h3 { font-family: ${style.headingFont}; }`,
    ...(style.rules ?? []).map((rule) => `${root} ${rule}`),
    ...(style.pillButtons ? [`${root} .app-button, ${root} .btn, ${root} .app-filter { border-radius: 999px; }`] : []),
    ...(style.groupColours ?? []).map((colour, i) =>
      `${root} .app-sidebar__group:nth-of-type(${i + 1}) .app-sidebar__label { color: var(--app-text); border-left: 0.3rem solid ${colour}; padding-left: 0.5rem; }`
      + ` ${root} .app-sidebar__group:nth-of-type(${i + 1}) .app-sidebar__icon { color: ${colour}; }`),
  ];
  if (style.groupColours) lines.push(`${root}[data-theme="light"] .app-sidebar__icon { filter: brightness(0.7); }`);
  return lines.join('\n');
}
