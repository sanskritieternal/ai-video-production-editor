import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CustomEndpoint } from './customEndpoints.ts';
import { endpointVoiceList } from './endpointVoices.ts';

const veo = { id: 'ep-v', label: 'VEO voice', baseUrl: 'https://api.veostudio.net/v1/', models: [], media: 'audio', format: 'openai' } as CustomEndpoint;
const reply = (body: unknown, status = 200) => async () => ({ ok: status === 200, status, text: JSON.stringify(body) });

test('a VEO Studio voice endpoint lists the voices of every type, once each', async () => {
  const asked: Array<{ url: string; auth?: string }> = [];
  const list = await endpointVoiceList(veo, 'k', async (url, init) => {
    asked.push({ url, auth: init?.headers?.Authorization });
    return (await reply({ types: [
      { id: 'premium', name: 'Premium', voices: [{ id: 'grace', name: 'Kore', gender: 'female', tone: 'Firm' }] },
      { id: 'global', name: 'Global', voices: [{ id: 'hi-in-madhur', name: 'Madhur', language: 'hi-IN', gender: 'male' }] },
      { id: 'standard', name: 'Standard', voices: [{ id: 'grace', name: 'Grace' }, { id: 'heart', name: 'Heart', language: 'en-us' }] },
    ] })());
  });
  assert.deepEqual(asked, [{ url: 'https://api.veostudio.net/v1/voices', auth: 'Bearer k' }]);
  assert.deepEqual(list.map((voice) => voice.id), ['grace', 'hi-in-madhur', 'heart']);
  assert.equal(list[0].label, 'Kore · female · Firm · Premium');
  const only = await endpointVoiceList({ ...veo, veo: { voiceType: 'global' } } as CustomEndpoint, 'k', reply({ types: [{ id: 'premium', voices: [{ id: 'grace' }] }, { id: 'global', voices: [{ id: 'hi-in-madhur' }] }] }));
  assert.deepEqual(only.map((voice) => voice.id), ['hi-in-madhur']);
});

test('another endpoint, a refusal and an empty list each say to type the voice', async () => {
  const other = { ...veo, label: 'My server', baseUrl: 'https://api.example.com/v1' } as CustomEndpoint;
  await assert.rejects(endpointVoiceList(other, '', reply({})), /"My server".*Type the voice name or id/);
  await assert.rejects(endpointVoiceList(veo, 'k', reply({}, 401)), /HTTP 401/);
  await assert.rejects(endpointVoiceList(veo, 'k', reply({ types: [] })), /Type the voice id/);
});
