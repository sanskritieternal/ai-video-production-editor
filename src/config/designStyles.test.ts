import test from 'node:test';
import assert from 'node:assert/strict';
import { DESIGN_STYLES, resolveDesignStyle, styleSheet, rgbChannels, type StyleThemeTokens } from './designStyles.ts';

const lum = (hex: string) => {
  const [r, g, b] = rgbChannels(hex).split(' ').map((v) => {
    const x = Number(v) / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('every style keeps text readable in both themes', () => {
  const weak: string[] = [];
  for (const style of DESIGN_STYLES) {
    for (const theme of ['dark', 'light'] as const) {
      const t: StyleThemeTokens = style[theme];
      const pairs: Array<[string, string, string]> = [
        ['white on action', '#ffffff', t.action], ['white on action hover', '#ffffff', t.actionHover],
        ...(['bg', 'panel', 'card', 'inset'] as const).flatMap((surface) =>
          (['text', 'muted', 'accent', 'success', 'warm', 'danger'] as const).map((ink): [string, string, string] => [`${ink} on ${surface}`, t[ink], t[surface]])),
      ];
      for (const [name, fg, bg] of pairs) if (ratio(fg, bg) < 4.5) weak.push(`${style.id} ${theme}: ${name} ${ratio(fg, bg).toFixed(2)}`);
    }
  }
  assert.deepEqual(weak, []);
});

test('a style sheet is scoped to its own style, so classic is untouched', () => {
  for (const style of DESIGN_STYLES) {
    for (const line of styleSheet(style).split('\n')) assert.ok(line.startsWith(`body[data-style="${style.id}"]`), line);
  }
});

test('with nothing chosen the app is Vivid; a chosen style, classic included, is kept', () => {
  assert.equal(resolveDesignStyle(null), 'vivid');
  assert.equal(resolveDesignStyle('unknown'), 'vivid');
  assert.equal(resolveDesignStyle('classic'), 'classic');
  assert.equal(resolveDesignStyle('studio'), 'studio');
});
