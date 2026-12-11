import test from 'node:test';
import assert from 'node:assert/strict';
import { checkImportLink, importFromLink, parseEndpointImport } from './endpointImport.ts';
import { ENDPOINT_PROMPT_EXAMPLE, endpointPrompt } from './endpointPrompt.ts';
import { ENDPOINT_PLACEHOLDERS } from './endpointMapping.ts';

const example = () => JSON.parse(ENDPOINT_PROMPT_EXAMPLE);
const read = (value: unknown) => parseEndpointImport(JSON.stringify(value));
const errorOf = (value: unknown) => {
  const result = read(value);
  return result.ok === false ? result.error : '';
};

test('the example in the prompt imports, also inside a code block with words around it', () => {
  const result = parseEndpointImport(`Here you go:\n\`\`\`json\n${ENDPOINT_PROMPT_EXAMPLE}\n\`\`\`\nTell me if it works.`);
  assert.ok(result.ok);
  assert.equal(result.endpoint.media, 'video');
  assert.equal(result.endpoint.baseUrl, 'https://api.example.com/v1');
  assert.deepEqual(result.endpoint.models, [{ id: 'example-model', label: 'Example model' }]);
  assert.equal(JSON.parse(result.endpoint.mapping!.requestBody).prompt, '{{prompt}}');
  assert.deepEqual(result.endpoint.mapping!.durationOptions, [5, 10]);
});

test('the prompt names every placeholder the app knows', () => {
  for (const name of ENDPOINT_PLACEHOLDERS) assert.ok(endpointPrompt().includes(`{{${name}}}`), name);
});

test('an OpenAI-compatible endpoint needs no mapping and refuses one', () => {
  const base = { type: 'text', format: 'openai', name: 'T', baseUrl: 'https://api.example.com/v1', models: ['a'] };
  assert.ok(read(base).ok);
  assert.match(errorOf({ ...base, mapping: {} }), /takes no "mapping"/);
});

test('a file that carries a key is refused', () => {
  assert.match(errorOf({ ...example(), apiKey: 'sk-1' }), /key or password/);
  const inBody = example();
  inBody.mapping.requestBody = JSON.stringify({ prompt: '{{prompt}}', api_key: 'sk-1' });
  assert.match(errorOf(inBody), /key or password/);
  const harmless = example();
  harmless.mapping.requestBody = { prompt: '{{prompt}}', max_tokens: '100' };
  assert.ok(read(harmless).ok);
});

test('what the app does not know is refused, not dropped', () => {
  assert.match(errorOf({ ...example(), headers: {} }), /Unknown field "headers"/);
  const extra = example();
  extra.mapping.uploadPath = 'files';
  assert.match(errorOf(extra), /mapping\.uploadPath/);
  const wrong = example();
  wrong.mapping.maxPolls = '240';
  assert.match(errorOf(wrong), /mapping\.maxPolls/);
  const placeholder = example();
  placeholder.mapping.requestBody = { image: '{{endImage}}' };
  assert.match(errorOf(placeholder), /endImage/);
});

test('bad input gives a sentence', () => {
  assert.equal(parseEndpointImport('  ').ok, false);
  assert.equal(parseEndpointImport('export default {}').ok, false);
  assert.equal(parseEndpointImport(`{"a":"${'x'.repeat(100_001)}"}`).ok, false);
  assert.match(errorOf({ ...example(), baseUrl: 'http://api.example.com' }), /https/);
  assert.match(errorOf({ ...example(), type: 'music' }), /"type"/);
});

test('a link must be https, or on this computer', () => {
  assert.equal(checkImportLink('https://example.com/a.json?raw=1').ok, true);
  assert.equal(checkImportLink('http://127.0.0.1:8000/a.json').ok, true);
  assert.equal(checkImportLink('http://example.com/a.json').ok, false);
  assert.equal(checkImportLink('https://user:pw@example.com/a.json').ok, false);
  assert.equal(checkImportLink('file:///c:/a.json').ok, false);
});

test('a link is read without credentials, and a web page is explained', async () => {
  let sent: RequestInit | undefined;
  const answer = (body: string, status = 200) => (async (_url: unknown, init?: RequestInit) => { sent = init; return new Response(body, { status }); }) as typeof fetch;
  assert.ok((await importFromLink('https://example.com/a.json', answer(ENDPOINT_PROMPT_EXAMPLE))).ok);
  assert.equal(sent?.credentials, 'omit');
  assert.equal(sent?.headers, undefined);
  const page = await importFromLink('https://example.com/docs', answer('<!doctype html><p>{}</p>'));
  assert.ok(page.ok === false && /web page/.test(page.error));
  const missing = await importFromLink('https://example.com/a.json', answer('', 404));
  assert.ok(missing.ok === false && /404/.test(missing.error));
});
