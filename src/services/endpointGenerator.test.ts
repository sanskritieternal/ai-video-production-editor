import test from 'node:test';
import assert from 'node:assert/strict';
import { GENERATOR_MAX_CHARS, buildGeneratorPrompt, hideKeys, runEndpointGenerator } from './endpointGenerator.ts';
import { ENDPOINT_PROMPT_EXAMPLE, endpointFormatRules, endpointPrompt } from './endpointPrompt.ts';

const docs = [{ role: 'user' as const, text: 'POST https://api.example.com/v1/generate …' }];
const replies = (...list: string[]) => {
  const asked: string[] = [];
  return { asked, ask: async (prompt: string) => { asked.push(prompt); return list.shift() ?? ''; } };
};

test('both prompts carry the same format rules', () => {
  assert.ok(endpointPrompt().includes(endpointFormatRules()));
  assert.ok(buildGeneratorPrompt(docs).includes(endpointFormatRules()));
  assert.match(buildGeneratorPrompt(docs), /POST https:\/\/api\.example\.com/);
});

test('settings from the AI are read like a file, with no warning for an address from the documentation', async () => {
  const { ask } = replies(`\`\`\`json\n${ENDPOINT_PROMPT_EXAMPLE}\n\`\`\``);
  const outcome = await runEndpointGenerator(docs, ask);
  assert.ok(outcome.kind === 'endpoint');
  assert.equal(outcome.endpoint.baseUrl, 'https://api.example.com/v1');
  assert.equal(outcome.warning, '');
});

test('an address that was not pasted is pointed out', async () => {
  const { ask } = replies(ENDPOINT_PROMPT_EXAMPLE);
  const outcome = await runEndpointGenerator([{ role: 'user', text: 'POST /generate' }], ask);
  assert.ok(outcome.kind === 'endpoint' && /api\.example\.com is not in what you pasted/.test(outcome.warning));
});

test('a question is shown as it is, also when it mentions a placeholder', async () => {
  const { ask, asked } = replies('Which field gives {{prompt}} back?');
  const outcome = await runEndpointGenerator(docs, ask);
  assert.ok(outcome.kind === 'message');
  assert.equal(outcome.text, 'Which field gives {{prompt}} back?');
  assert.equal(outcome.turns.length, 2);
  assert.equal(asked.length, 1);
});

test('unreadable settings are sent back once with the reason', async () => {
  const bad = ENDPOINT_PROMPT_EXAMPLE.replace('"type": "video"', '"type": "film"');
  const fixed = replies(bad, ENDPOINT_PROMPT_EXAMPLE);
  assert.equal((await runEndpointGenerator(docs, fixed.ask)).kind, 'endpoint');
  assert.match(fixed.asked[1], /"type" must be one of/);
  const twice = replies(bad, bad, ENDPOINT_PROMPT_EXAMPLE);
  const outcome = await runEndpointGenerator(docs, twice.ask);
  assert.ok(outcome.kind === 'message' && /could not be read/.test(outcome.text));
  assert.equal(twice.asked.length, 2);
});

test('too much text and an empty answer give a sentence', async () => {
  await assert.rejects(runEndpointGenerator([{ role: 'user', text: 'x'.repeat(GENERATOR_MAX_CHARS + 1) }], replies('a').ask), /too much text/);
  await assert.rejects(runEndpointGenerator(docs, replies('').ask), /empty answer/);
});

test('keys in pasted documentation are hidden, ordinary words are not', () => {
  const result = hideKeys('Authorization: Bearer abc123def456ghi789jkl0 and key sk-proj_1234567890abcdefgh. Send the Bearer authentication-header-value.');
  assert.equal(result.hidden, 2);
  assert.doesNotMatch(result.text, /abc123def|sk-proj_123/);
  assert.match(result.text, /authentication-header-value/);
  assert.equal(hideKeys('POST /v1/videos with a prompt').hidden, 0);
});
