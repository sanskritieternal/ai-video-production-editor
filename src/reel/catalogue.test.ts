import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PRODUCTS, parseCatalogue, parseCsvTable, productToAdInput } from './catalogue.ts';
import { runCatalogueBatch, productFileName, type ProductResult } from './catalogueBatch.ts';
import { makeAdScript } from './adSession.ts';

const SHOPIFY = `Handle,Title,Body (HTML),Vendor,Variant Price,Image Src
blue-mug,"Blue Mug","<p>A 350 ml mug, glazed by hand.</p><p>Dishwasher safe.</p>",Acme Pots,12.50,https://cdn.example/mug1.jpg
blue-mug,,,,12.50,https://cdn.example/mug2.jpg
red-pot,Red Pot,"Holds ""three"" plants, with a drip tray.",Acme Pots,,
,,,,,
`;

const MERCHANT = `<?xml version="1.0"?><rss xmlns:g="http://base.google.com/ns/1.0"><channel><title>Shop</title>
<item><g:id>A1</g:id><title><![CDATA[Desk Lamp & Stand]]></title><description>Warm light. Folds flat.</description><link>https://shop.example/lamp</link><g:image_link>https://shop.example/lamp.jpg</g:image_link><g:price>29.00 USD</g:price><g:brand>Lumo</g:brand></item>
<item><g:id>A2</g:id><description>No title here</description></item>
</channel></rss>`;

test('CSV: quoted cells, doubled quotes and a semicolon or tab header', () => {
  assert.deepEqual(parseCsvTable('a,b\n"x, y","say ""hi"""\n'), [['a', 'b'], ['x, y', 'say "hi"']]);
  assert.deepEqual(parseCsvTable('a;b\n1;2'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCsvTable('a\tb\n1\t2'), [['a', 'b'], ['1', '2']]);
});

test('a Shopify-style export: one product per handle, extra rows only fill gaps, HTML is stripped, nothing is invented', () => {
  const read = parseCatalogue(SHOPIFY);
  assert.equal(read.format, 'csv');
  assert.equal(read.products.length, 2);
  const [mug, pot] = read.products;
  assert.deepEqual({ ...mug }, { id: 'blue-mug', title: 'Blue Mug', description: 'A 350 ml mug, glazed by hand. Dishwasher safe.', price: '12.50', brand: 'Acme Pots', link: '', imageUrl: 'https://cdn.example/mug1.jpg' });
  assert.equal(pot.price, '', 'no price in the feed means no price');
  assert.equal(pot.description, 'Holds "three" plants, with a drip tray.');
});

test('a Google Merchant style XML feed, with CDATA and entities; items without a title are skipped', () => {
  const read = parseCatalogue(MERCHANT);
  assert.equal(read.format, 'xml');
  assert.equal(read.skipped, 1);
  assert.deepEqual({ ...read.products[0] }, { id: 'A1', title: 'Desk Lamp & Stand', description: 'Warm light. Folds flat.', price: '29.00 USD', brand: 'Lumo', link: 'https://shop.example/lamp', imageUrl: 'https://shop.example/lamp.jpg' });
});

test('an Atom feed takes the address from link href; an empty or unreadable file gives no products', () => {
  const atom = '<feed><entry><title>Chair</title><summary>Oak chair.</summary><link href="https://s.example/chair"/></entry></feed>';
  assert.equal(parseCatalogue(atom).products[0].link, 'https://s.example/chair');
  for (const bad of ['', 'just words', '<rss></rss>', 'a,b\n']) assert.deepEqual(parseCatalogue(bad).products, [], bad);
});

test('big feeds are cut at the product limit and say so', () => {
  const rows = ['Title'].concat(Array.from({ length: MAX_PRODUCTS + 5 }, (_, i) => `Item ${i}`)).join('\n');
  const read = parseCatalogue(rows);
  assert.equal(read.products.length, MAX_PRODUCTS);
  assert.equal(read.truncated, true);
});

test('the ad input holds the feed facts, and the price is the offer only when the feed has one', () => {
  const [mug, pot] = parseCatalogue(SHOPIFY).products;
  const a = productToAdInput(mug, { language: 'en', lengthSec: 20, cta: 'Order today' });
  assert.equal(a.offer, 'Price: 12.50');
  assert.deepEqual(a.facts, ['Blue Mug', 'Brand: Acme Pots', 'A 350 ml mug, glazed by hand.', 'Dishwasher safe.']);
  assert.equal(productToAdInput(pot, { language: 'en', lengthSec: 20 }).offer, undefined);
});

test('a price the feed does not have is caught by the claim check', async () => {
  const [, pot] = parseCatalogue(SHOPIFY).products;
  const reply = '{"lines":[{"role":"hook","text":"Plants need a home","keyWords":[]},{"role":"body","text":"Only 9.99 today","keyWords":[]}]}';
  const made = await makeAdScript(productToAdInput(pot, { language: 'en', lengthSec: 20 }), async () => reply);
  assert.deepEqual(made.claims.map((c) => c.token).sort(), ['9.99', 'only']);
});

test('the batch goes product by product; a flagged script is not rendered, an error does not stop the rest, and Stop skips what is left', async () => {
  const products = parseCatalogue(`Title,Price\nOne,1\nTwo,2\nThree,3\nFour,4`).products;
  const seen: string[] = [];
  const statuses: Record<string, ProductStatus[]> = {};
  type ProductStatus = ProductResult['status'];
  let stop = false;
  const results = await runCatalogueBatch(products, {
    script: async (p) => ({ lines: [{ text: p.title, role: 'hook', keyWords: [] }], claims: p.title === 'Two' ? [{ line: 0, token: 'best', reason: 'loaded-word' as const }] : [] }),
    voice: async (_lines, p) => { if (p.title === 'Three') throw new Error('voice down'); return { for: p.title }; },
    render: async (track, p) => { seen.push(p.title); if (p.title === 'One') stop = true; return { path: `C:/out/${p.title}.mp4` }; },
  }, { onStatus: (r) => { (statuses[r.id] ??= []).push(r.status); }, shouldStop: () => stop });
  assert.deepEqual(seen, ['One']);
  assert.deepEqual(results.map((r) => r.status), ['done', 'skipped', 'skipped', 'skipped']);
  assert.deepEqual(statuses['row-1'], ['script', 'voice', 'render', 'done']);

  const again = await runCatalogueBatch(products, {
    script: async (p) => ({ lines: [{ text: p.title, role: 'hook', keyWords: [] }], claims: p.title === 'Two' ? [{ line: 0, token: 'best', reason: 'loaded-word' as const }] : [] }),
    voice: async (_l, p) => { if (p.title === 'Three') throw new Error('voice down'); return {}; },
    render: async (_t, p) => ({ path: `${p.title}.mp4` }),
  });
  assert.deepEqual(again.map((r) => r.status), ['done', 'needs-review', 'error', 'done']);
  assert.equal(again[1].claims?.[0].token, 'best');
  assert.equal(again[2].error, 'voice down');
});

test('file names are readable and unique inside a batch', () => {
  const taken = new Set<string>();
  const p = (title: string) => ({ id: 'x', title, description: '', price: '', brand: '', link: '', imageUrl: '' });
  assert.equal(productFileName(p('Blue Mug / 350ml!'), taken), 'Blue Mug 350ml');
  assert.equal(productFileName(p('Blue Mug 350ml'), taken), 'Blue Mug 350ml 2');
  assert.equal(productFileName(p('???'), taken), 'x');
});
