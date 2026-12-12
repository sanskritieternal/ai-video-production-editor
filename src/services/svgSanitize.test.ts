import test from 'node:test';
import assert from 'node:assert/strict';

import { MAX_SVG_BYTES, sanitizeSvg } from './svgSanitize.ts';

const ok = (text: string) => {
  const result = sanitizeSvg(text);
  assert.ok(result.ok, result.ok ? '' : result.reason);
  return result.ok ? result.svg : '';
};

test('a plain drawing passes through with its shapes and colours', () => {
  const svg = ok('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0L10 10" fill="#ff0000"/><circle cx="5" cy="5" r="2"/></svg>');
  assert.match(svg, /<svg[^>]*viewBox="0 0 10 10"/);
  assert.match(svg, /<path d="M0 0L10 10" fill="#ff0000"\/>/);
  assert.match(svg, /<circle/);
});

test('an xml line and comments are dropped', () => {
  const svg = ok('<?xml version="1.0"?><!-- hi --><svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>');
  assert.doesNotMatch(svg, /xml version|hi/);
});

test('script, foreignObject and style are removed with everything inside them', () => {
  const svg = ok('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><foreignObject><div onclick="x()">hi</div></foreignObject><style>@import url(http://evil/x.css);</style><rect width="1" height="1"/></svg>');
  assert.doesNotMatch(svg, /script|foreignObject|alert|style|import|div|hi/i);
  assert.match(svg, /<rect/);
});

test('event attributes are removed, also in odd cases', () => {
  const svg = ok('<svg xmlns="http://www.w3.org/2000/svg" onload="x()"><rect width="1" OnClick="y()" height=\'1\' onmouseover = "z()"/></svg>');
  assert.doesNotMatch(svg, /on[a-z]+\s*=/i);
  assert.match(svg, /<rect/);
});

test('a > inside an attribute value cannot hide a tag', () => {
  const svg = ok('<svg xmlns="http://www.w3.org/2000/svg"><rect data-x="a>b" width="1"/><script>alert(1)</script></svg>');
  assert.doesNotMatch(svg, /script|alert/);
});

test('href and url() that leave the file are removed; those inside the file stay', () => {
  const svg = ok('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><defs><linearGradient id="g"><stop offset="0" stop-color="#000"/></linearGradient></defs><use href="http://evil/x.svg#a"/><use xlink:href="#g"/><rect fill="url(http://evil/p.png)" width="1" height="1"/><rect fill="url(#g)" width="1" height="1"/><a href="javascript:alert(1)"><rect width="1" height="1"/></a></svg>');
  assert.doesNotMatch(svg, /evil|javascript/);
  assert.match(svg, /xlink:href="#g"/);
  assert.match(svg, /fill="url\(#g\)"/);
});

test('image elements and data: addresses are not allowed', () => {
  const svg = ok('<svg xmlns="http://www.w3.org/2000/svg"><image href="data:image/png;base64,AAAA" width="1" height="1"/><rect width="1" height="1"/></svg>');
  assert.doesNotMatch(svg, /image|data:/i);
});

test('a style attribute with an outside url or expression is removed', () => {
  const svg = ok('<svg xmlns="http://www.w3.org/2000/svg"><rect style="fill:url(http://evil/a)" width="1" height="1"/><rect style="fill:red" width="2" height="2"/></svg>');
  assert.doesNotMatch(svg, /evil/);
  assert.match(svg, /style="fill:red"/);
});

test('a document type declaration or entity is refused', () => {
  const result = sanitizeSvg('<!DOCTYPE svg [<!ENTITY x "y">]><svg xmlns="http://www.w3.org/2000/svg"><text>&x;</text></svg>');
  assert.equal(result.ok, false);
});

test('animation elements that can set an href or run later are removed', () => {
  const svg = ok('<svg xmlns="http://www.w3.org/2000/svg"><a><set attributeName="href" to="javascript:alert(1)"/><animate attributeName="href" values="javascript:alert(1)"/></a><rect width="1" height="1"/></svg>');
  assert.doesNotMatch(svg, /set|animate|javascript/i);
});

test('text inside text elements is kept; stray text elsewhere is dropped', () => {
  const svg = ok('<svg xmlns="http://www.w3.org/2000/svg">stray<text x="1" y="1">Hello</text></svg>');
  assert.match(svg, />Hello<\/text>/);
  assert.doesNotMatch(svg, /stray/);
});

test('not an svg, an empty answer, a PNG and an oversize file are refused with a sentence', () => {
  for (const text of ['', '<html><body>hi</body></html>', '\u0089PNG\r\n', 'plain words']) {
    const result = sanitizeSvg(text);
    assert.equal(result.ok, false);
    if (!result.ok) assert.ok(result.reason.length > 10);
  }
  const big = `<svg xmlns="http://www.w3.org/2000/svg">${'<rect width="1" height="1"/>'.repeat(Math.ceil(MAX_SVG_BYTES / 20))}</svg>`;
  assert.equal(sanitizeSvg(big).ok, false);
});

test('a cut-off file gets its end tags so it is a valid SVG', () => {
  const result = sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg"><g><rect width="1" height="1"/>');
  assert.ok(result.ok);
  if (result.ok) assert.match(result.svg, /<\/g><\/svg>$/);
});
