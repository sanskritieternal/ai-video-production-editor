import test from 'node:test';
import assert from 'node:assert/strict';

import { buildInvoiceHtml, escapeHtml, formatCurrency } from './invoiceHtml.ts';
import { summarizeByScene, summarizeUsage } from './usageCost.ts';
import type { CostRate, UsageEntry } from '../types.ts';

let n = 0;
const entry = (model: string, kind: UsageEntry['kind'], units: number, extra: Partial<UsageEntry> = {}): UsageEntry =>
  ({ id: `e${++n}`, provider: 'fal', model, kind, units, unitLabel: 'request', createdAt: '2026-12-14T00:00:00Z', ...extra });
const rate = (kind: CostRate['kind'], unitCost: number, model: string): CostRate => ({ id: `r${++n}`, provider: 'fal', model, kind, unitCost, unitLabel: 'request' });

const build = (entries: UsageEntry[], rates: CostRate[], over: Record<string, unknown> = {}) => {
  const summary = summarizeUsage(entries, rates);
  const byScene = summarizeByScene(entries, rates);
  const extras = [{ id: 'x', label: 'Colour grade', amount: 5 }];
  const grandTotal = summary.pricedTotal + 5 + 10;
  return {
    html: buildInvoiceHtml({
      projectName: 'My <Film>', currency: 'USD', toDisplay: (usd) => usd, summary, byScene, extraItems: extras,
      includeSoftwareFee: true, softwareLabel: 'License', softwareFee: 10, grandTotal, invoiceNotes: 'Thanks & bye', ...over,
    }),
    summary, byScene, grandTotal,
  };
};

const SCENE_ENTRIES = [
  entry('v', 'video', 2, { sceneNumber: 1, shot: 1 }),
  entry('v', 'video', 2, { sceneNumber: 1, shot: 1, attempt: 2 }),
  entry('v', 'video', 1, { sceneNumber: 2, shot: 3 }),
  entry('mystery', 'image', 4, { sceneNumber: 2, shot: 4 }),
  entry('v', 'video', 1, { outcome: 'failed', sceneNumber: 2, shot: 3 }),
  entry('v', 'video', 3),
];
const RATES = [rate('video', 10, 'v')];

test('the invoice has a Usage by scene table with the same rows as summarizeByScene, No scene last, and Not priced shown honestly', () => {
  const { html, byScene } = build(SCENE_ENTRIES, RATES);
  assert.match(html, /<h2>Usage by scene<\/h2>/);
  assert.match(html, /<th>Scene<\/th><th>Paid entries<\/th><th>Retries<\/th><th>Cost<\/th>/);
  const section = html.slice(html.indexOf('Usage by scene'));
  assert.ok(section.indexOf('Scene 1') < section.indexOf('Scene 2') && section.indexOf('Scene 2') < section.indexOf('No scene'));
  assert.match(section, /<tr><td>Scene 1<\/td><td>2<\/td><td>1<\/td><td>\$40\.00<\/td><\/tr>/);
  assert.match(section, /<tr><td>Scene 2<\/td><td>2<\/td><td>0<\/td><td>\$10\.00 \+ 1 not priced<\/td><\/tr>/);
  assert.match(section, /<tr><td>No scene<\/td><td>1<\/td><td>0<\/td><td>\$30\.00<\/td><\/tr>/);
  assert.equal(byScene.scenes.length, 3);
});

test('the usage total of the scene table equals the usage total above it; the invoice total is unchanged', () => {
  const { html, summary, byScene, grandTotal } = build(SCENE_ENTRIES, RATES);
  assert.ok(Math.abs(byScene.pricedTotal - summary.pricedTotal) < 1e-9);
  assert.match(html, /Usage total \(priced\)<\/td><td><\/td><td><\/td><td>\$80\.00<\/td>/);
  assert.equal(grandTotal, 95);
  assert.match(html, /<p class="total">Total: \$95\.00<\/p>/);
});

test('the item table is as before: one line per model, Not priced rate, extras, software fee, partial sentence, notes', () => {
  const { html } = build(SCENE_ENTRIES, RATES);
  assert.match(html, /<tr><th>Item<\/th><th>Units<\/th><th>Rate<\/th><th>Total<\/th><\/tr>/);
  assert.match(html, /<td>mystery<\/td><td>4\.00 request<\/td><td>Not priced<\/td><td>-<\/td>/);
  assert.match(html, /<td>Colour grade<\/td><td>-<\/td><td>-<\/td><td>\$5\.00<\/td>/);
  assert.match(html, /<td>License<\/td><td>-<\/td><td>-<\/td><td>\$10\.00<\/td>/);
  assert.match(html, /Partial: 1 line not priced; 1 failed or cancelled attempt with no known charge\. The total does not include them\./);
  assert.match(html, /<p>Thanks &amp; bye<\/p>/);
  assert.match(html, /Project: My &lt;Film&gt;/);
});

test('with no scene tagged the scene table is left out, so an old project prints exactly as before', () => {
  const { html } = build([entry('v', 'video', 2), entry('v', 'video', 1)], RATES);
  assert.doesNotMatch(html, /Usage by scene/);
  assert.doesNotMatch(html, /No scene/);
  assert.match(html, /<td>v<\/td><td>3\.00 request<\/td><td>\$10\.00<\/td><td>\$30\.00<\/td>/);
});

test('an invoice never shows an estimate, even when estimates are saved', () => {
  const entries = [entry('v', 'video', 2, { sceneNumber: 1, shot: 1 })];
  const summary = summarizeUsage(entries, RATES);
  const byScene = summarizeByScene(entries, RATES, [{ id: 'e', createdAt: '2026-12-14T00:00:00Z', page: 'filming', sceneNumber: 1, shot: 1, amount: 12.34, source: 'listed' }]);
  const html = buildInvoiceHtml({ currency: 'USD', toDisplay: (u) => u, summary, byScene, extraItems: [], includeSoftwareFee: false, softwareLabel: '', softwareFee: 0, grandTotal: summary.pricedTotal });
  assert.doesNotMatch(html, /12\.34|[Ee]stimate/);
  assert.match(html, /Project: Untitled Project/);
});

test('display currency is applied to every amount, scene table included', () => {
  const entries = [entry('v', 'video', 1, { sceneNumber: 1, shot: 1 })];
  const summary = summarizeUsage(entries, RATES);
  const byScene = summarizeByScene(entries, RATES);
  const html = buildInvoiceHtml({ currency: 'EUR', toDisplay: (u) => u * 0.5, summary, byScene, extraItems: [], includeSoftwareFee: false, softwareLabel: '', softwareFee: 0, grandTotal: summary.pricedTotal });
  assert.match(html, /<tr><td>Scene 1<\/td><td>1<\/td><td>0<\/td><td>.?5\.00<\/td><\/tr>/);
  assert.doesNotMatch(html, /10\.00/);
});

test('escapeHtml and formatCurrency keep their old behaviour', () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  assert.equal(formatCurrency(1234.5, 'USD'), '$1,234.50');
  assert.equal(formatCurrency(0.0004, 'USD'), '$0.000400');
});
