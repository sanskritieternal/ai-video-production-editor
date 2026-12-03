import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSiteUrl, decodeEntities, extractSiteFacts, factsForPrompt, normaliseHex, pickColours } from './siteFacts.ts';
import { AD_TRUTHFULNESS_RULE, buildAdScriptPrompt, unsupportedClaims } from './adScript.ts';
import { parseReelScriptReply, TRUTHFULNESS_RULE } from './scriptPrompt.ts';

const PAGE = `<!doctype html><html lang="en-GB"><head>
<title>Acme Planner &mdash; plan your week</title>
<meta name="description" content="A weekly planner that fits on one page &amp; syncs to your phone.">
<meta name="keywords" content="planner, weekly, productivity">
<meta property="og:site_name" content="Acme">
<meta property="og:image" content="/img/share.png">
<meta name="theme-color" content="#3366ff">
<link rel="icon" href="/favicon.png">
<style>.a{color:#ff0000}.b{color:#ff0000}.c{color:#cccccc}</style>
<script>var x = "<h1>not a heading</h1>"; // #00ff00</script>
</head><body>
<nav><ul><li>Home page link</li></ul></nav>
<h1>Plan your week in five minutes</h1>
<h2>Why people use it</h2>
<ul><li>Fits on one printed page</li><li>Syncs to your phone</li><li>Home</li><li>${'Very long paragraph text '.repeat(15)}</li></ul>
<form><h3>Sign up now</h3></form>
<footer><li>Copyright notice that is in the footer</li></footer>
</body></html>`;

test('facts come from the page: title, description, keywords, headings and feature lists, once each', () => {
  const read = extractSiteFacts(PAGE, 'https://acme.example/');
  const byKind = (kind: string) => read.facts.filter((f) => f.kind === kind).map((f) => f.text);
  assert.deepEqual(byKind('title'), ['Acme Planner - plan your week']);
  assert.deepEqual(byKind('description'), ['A weekly planner that fits on one page & syncs to your phone.']);
  assert.deepEqual(byKind('keyword'), ['planner', 'weekly', 'productivity']);
  assert.deepEqual(byKind('heading'), ['Plan your week in five minutes', 'Why people use it']);
  assert.deepEqual(byKind('feature'), ['Fits on one printed page', 'Syncs to your phone']);
  assert.equal(new Set(read.facts.map((f) => f.id)).size, read.facts.length, 'unique ids');
  assert.equal(read.siteName, 'Acme');
  assert.equal(read.language, 'en');
});

test('scripts, styles, navigation, forms and footers are never read as content', () => {
  const text = extractSiteFacts(PAGE, 'https://acme.example/').facts.map((f) => f.text).join(' | ');
  assert.doesNotMatch(text, /not a heading|Sign up now|Copyright notice|Home page link/);
});

test('assets: theme colour first, then the most used non-grey colours, absolute picture and icon addresses', () => {
  const { assets } = extractSiteFacts(PAGE, 'https://acme.example/shop/');
  assert.deepEqual(assets.colours, ['#3366FF', '#FF0000']);
  assert.equal(assets.imageUrl, 'https://acme.example/img/share.png');
  assert.equal(assets.logoUrl, 'https://acme.example/favicon.png');
  assert.deepEqual(pickColours('<p style="color:#888"></p><i style="color:#bbb"></i>'), []);
  assert.equal(normaliseHex('#f60'), '#FF6600');
  assert.equal(normaliseHex('blue'), undefined);
});

test('an empty or broken page gives no facts and no error', () => {
  for (const html of ['', '<html>', 'plain text only', '<h1></h1><li>   </li>']) {
    const read = extractSiteFacts(html, 'https://x.example/');
    assert.deepEqual(read.facts, [], html);
  }
});

test('entities are decoded and very long text is cut', () => {
  assert.equal(decodeEntities('Tom &amp; Jerry &#8212; &#x41;&nbsp;B &unknown;'), 'Tom & Jerry — A B &unknown;');
  const read = extractSiteFacts(`<h1>${'word '.repeat(100)}</h1>`, 'https://x.example/');
  assert.ok(read.facts[0].text.length <= 220);
  assert.ok(read.facts[0].text.endsWith('…'));
});

test('only public https addresses can be read', () => {
  assert.deepEqual(checkSiteUrl('acme.example/shop'), { ok: true, url: 'https://acme.example/shop' });
  assert.equal(checkSiteUrl('  https://Acme.Example ').ok, true);
  for (const bad of ['', 'http://acme.example', 'ftp://acme.example', 'https://localhost:3000', 'https://127.0.0.1/', 'https://192.168.1.5', 'https://10.0.0.2', 'https://172.16.0.1', 'https://169.254.169.254/latest', 'https://[::1]/', 'https://intranet', 'https://printer.local', 'javascript:alert(1)', 'not a url']) {
    assert.equal(checkSiteUrl(bad).ok, false, bad);
  }
});

test('the ad prompt carries the strict rule, only the kept facts, the offer, and the shape', () => {
  const prompt = buildAdScriptPrompt({ productName: 'Acme Planner', audience: 'busy parents', offer: '20% off until Friday', facts: ['Fits on one printed page', '  ', 'Syncs to your phone'], language: 'en', lengthSec: 30, cta: 'Visit acme.example' });
  assert.ok(prompt.includes(TRUTHFULNESS_RULE) && prompt.includes(AD_TRUTHFULNESS_RULE));
  assert.ok(prompt.includes('- Fits on one printed page') && prompt.includes('- Syncs to your phone'));
  assert.equal(prompt.match(/^- /gm)?.length, 2);
  assert.ok(prompt.includes('OFFER: 20% off until Friday'));
  assert.ok(prompt.includes('busy parents') && prompt.includes('Visit acme.example'));
  assert.match(prompt, /problem.*solution.*how it works.*call to action/i);
  const bare = buildAdScriptPrompt({ productName: 'X', facts: [], language: 'ur', lengthSec: 20 });
  assert.match(bare, /do not mention any price, discount or deadline/);
  assert.match(bare, /none given/);
  assert.match(bare, /Urdu/);
});

test('numbers and loaded words that the facts and the offer do not contain are flagged, covered ones are not', () => {
  const lines = parseReelScriptReply('{"lines":[{"role":"hook","text":"Plan your week in 5 minutes"},{"role":"body","text":"Join 10,000 happy users"},{"role":"body","text":"20% off until Friday"},{"role":"body","text":"The best planner, guaranteed"},{"role":"cta","text":"Visit acme.example today"}]}');
  const claims = unsupportedClaims(lines, ['Plan your week in five minutes', 'Fits on one printed page', '20% off until Friday', 'Acme Planner']);
  assert.deepEqual(claims.map((c) => `${c.line}:${c.token}:${c.reason}`), ['0:5:number', '1:10,000:number', '3:best:loaded-word', '3:guaranteed:loaded-word']);
  assert.deepEqual(unsupportedClaims(lines.slice(2, 3), ['20% off until Friday']), []);
  assert.deepEqual(unsupportedClaims(lines.slice(3, 4), ['The best planner, guaranteed']), []);
  assert.deepEqual(unsupportedClaims([], []), []);
});

test('factsForPrompt gives only the ticked facts, trimmed and non-empty', () => {
  assert.deepEqual(factsForPrompt([
    { id: 'a', kind: 'title', text: ' One ', kept: true }, { id: 'b', kind: 'feature', text: '', kept: true },
    { id: 'c', kind: 'feature', text: 'Unticked', kept: false },
  ]), ['One']);
});

test('title, description and headings start ticked; keywords and list items start unticked; dated news rows are skipped', () => {
  const read = extractSiteFacts(PAGE + '<ul><li>2026- 11-24 Reopening the grants program</li></ul>', 'https://acme.example/');
  const kept = (kind: string) => read.facts.filter((f) => f.kind === kind).every((f) => f.kept);
  const unkept = (kind: string) => read.facts.filter((f) => f.kind === kind).every((f) => !f.kept);
  assert.ok(kept('title') && kept('description') && kept('heading'));
  assert.ok(unkept('keyword') && unkept('feature'));
  assert.ok(!read.facts.some((f) => /Reopening/.test(f.text)));
});

test('readSite checks the address, reads the page, and explains failures; makeAdScript returns the claims to show', async () => {
  const { readSite, makeAdScript, describeClaim } = await import('./adSession.ts');
  const read = await readSite('acme.example', async (url) => { assert.equal(url, 'https://acme.example/'); return PAGE; });
  assert.ok(read.facts.length > 3);
  await assert.rejects(readSite('http://x.example', async () => PAGE), /https/);
  await assert.rejects(readSite('acme.example', async () => { throw new Error('blocked'); }), /could not be read \(blocked\).*type the facts yourself/);
  // the desktop reader's own sentence is not wrapped a second time
  await assert.rejects(readSite('acme.example', async () => { throw new Error('The page could not be read (HTTP 403). Some sites block it.'); }), (error: Error) => error.message === 'The page could not be read (HTTP 403). Some sites block it. You can type the facts yourself below.');
  await assert.rejects(readSite('acme.example', async () => '<html></html>'), /No readable text/);
  const reply = '{"lines":[{"role":"hook","text":"Weeks feel too busy","keyWords":["busy"]},{"role":"body","text":"Join 10,000 happy users","keyWords":[]},{"role":"cta","text":"Visit acme.example","keyWords":[]}]}';
  const result = await makeAdScript({ productName: 'Acme Planner', facts: ['Fits on one printed page'], language: 'en', lengthSec: 20, cta: 'Visit acme.example' }, async () => reply);
  assert.equal(result.lines.length, 3);
  assert.deepEqual(result.claims.map((c) => c.token), ['10,000']);
  assert.match(describeClaim(result.claims[0], result.lines), /Line 2 .*10,000/);
  await assert.rejects(makeAdScript({ productName: ' ', facts: [], language: 'en', lengthSec: 20 }, async () => reply), /product name/);
  await assert.rejects(makeAdScript({ productName: 'X', facts: [], language: 'en', lengthSec: 20 }, async () => 'nonsense'), /did not return a script/);
});
