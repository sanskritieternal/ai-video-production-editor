import test from 'node:test';
import assert from 'node:assert/strict';
import { ENDPOINT_PRESETS } from './endpointPresets.ts';
import { mappingProblem, renderBody, sanitizeMapping } from './endpointMapping.ts';
import { validateEndpointBaseUrl } from './customEndpoints.ts';
import { endpointAuthHeaders } from './endpointRunner.ts';

test('every preset has a usable address, and every custom JSON one a valid mapping', () => {
  assert.equal(new Set(ENDPOINT_PRESETS.map((preset) => preset.id)).size, ENDPOINT_PRESETS.length);
  for (const preset of ENDPOINT_PRESETS) {
    assert.equal(validateEndpointBaseUrl(preset.baseUrl).ok, true, preset.id);
    assert.ok(preset.label.length <= 40, preset.id);
    if (preset.format !== 'json') { assert.equal(preset.mapping, undefined, preset.id); continue; }
    assert.ok(preset.mapping, preset.id);
    assert.equal(mappingProblem(preset.mapping, preset.media), null, preset.id);
    assert.deepEqual(sanitizeMapping(preset.mapping, preset.media), preset.mapping, `${preset.id} survives saving unchanged`);
  }
});

test('Gull Auto Boot sends the key as X-API-Key and follows generate, status, download', () => {
  const video = ENDPOINT_PRESETS.find((preset) => preset.id === 'gullautoboot-video')!;
  assert.deepEqual(endpointAuthHeaders(video.mapping!, 'apk_test'), { 'X-API-Key': 'apk_test' });
  assert.equal(video.mapping!.submitPath, 'api/v1/generate');
  assert.equal(JSON.parse(video.mapping!.requestBody.replace(/\{\{\w+\}\}/g, 'x')).generation_type, 'text_to_video');
  assert.equal(video.mapping!.statusPath, 'api/v1/status/{{jobId}}');
  assert.equal(video.mapping!.downloadPath, 'api/v1/download/{{jobId}}');
});

test('Together AI images are asked for by width and height, as numbers', () => {
  const preset = ENDPOINT_PRESETS.find((item) => item.id === 'together-image')!;
  const body = renderBody(preset.mapping!.requestBody, { model: 'm', prompt: 'p', width: 1536, height: 1024 });
  assert.deepEqual(body, { model: 'm', prompt: 'p', width: 1536, height: 1024, n: 1 });
});
