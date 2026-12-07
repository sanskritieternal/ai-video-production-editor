import assert from 'node:assert/strict';
import test from 'node:test';
import { saveEndpoint } from './customEndpoints.ts';
import { saveVoiceEndpoint } from './voiceEndpoint.ts';
import { getAiModelDefaults, getAiProviderDefaults, setAiModelDefaults, setAiProviderDefaults } from './aiProviderDefaults.ts';
import { loadPageVoiceSource, pageVoiceReady, pageVoiceSettings, savePageVoiceSource } from './pageVoiceSource.ts';

const withStorage = (run: () => void) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const data: Record<string, string> = {};
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { localStorage: { getItem: (key: string) => data[key] ?? null, setItem: (key: string, value: string) => { data[key] = value; }, removeItem: (key: string) => { delete data[key]; } } },
  });
  try { run(); }
  finally {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else delete (globalThis as { window?: unknown }).window;
  }
};

/** A voice endpoint of the user's, saved the way Settings, AI providers saves it; returns the model id the pickers use. */
const addVoiceEndpoint = (): string => {
  const saved = saveEndpoint({ label: 'My voice', baseUrl: 'http://localhost:9/v1', media: 'audio', models: [{ id: 'speak-1', label: 'Speak 1' }] });
  assert.ok(saved.ok, 'the test endpoint saves');
  return `${saved.endpoint.id}/speak-1`;
};

test('the narration source is the free voices unless a voice endpoint is saved and chosen', () => {
  withStorage(() => {
    assert.equal(loadPageVoiceSource(), 'edge');
    savePageVoiceSource('endpoint');
    assert.equal(loadPageVoiceSource(), 'edge', 'chosen, but no voice endpoint exists');
    const id = addVoiceEndpoint();
    saveVoiceEndpoint(id);
    assert.equal(loadPageVoiceSource(), 'endpoint');
    savePageVoiceSource('edge');
    assert.equal(loadPageVoiceSource(), 'edge');
  });
});

test('a voice endpoint that was removed after it was chosen falls back to the free voices', () => {
  withStorage(() => {
    const id = addVoiceEndpoint();
    saveVoiceEndpoint(id);
    savePageVoiceSource('endpoint');
    assert.equal(loadPageVoiceSource(), 'endpoint');
    saveVoiceEndpoint('');
    assert.equal(loadPageVoiceSource(), 'edge');
  });
});

test('speaking asks for the Edge voice by name, or for the custom engine that brings its own voice', () => {
  assert.deepEqual(pageVoiceSettings('en-US-AriaNeural', 'edge'), { engine: 'edge', voice: 'en-US-AriaNeural', rate: 0, pitch: 0, volume: 0 });
  assert.deepEqual(pageVoiceSettings('en-US-AriaNeural', 'endpoint'), { engine: 'custom', voice: '', rate: 0, pitch: 0, volume: 0 });
  assert.equal(pageVoiceReady('', 'edge'), false, 'an Edge voice needs a name');
  assert.equal(pageVoiceReady('en-US-AriaNeural', 'edge'), true);
  assert.equal(pageVoiceReady('', 'endpoint'), true, 'the endpoint needs no name');
});

test('a voice endpoint can be the default voice, and only a saved one counts', () => {
  withStorage(() => {
    setAiProviderDefaults({ text: 'gemini', image: 'gemini', video: 'gemini', voice: 'custom', music: 'lyria2' });
    assert.equal(getAiProviderDefaults().voice, 'custom');
    setAiModelDefaults({ image: '', video: '', voice: 'ep-nobody/speak-1' });
    assert.equal(getAiModelDefaults().voice, '', 'a voice endpoint that does not exist is not kept');
    const id = addVoiceEndpoint();
    setAiModelDefaults({ image: '', video: '', voice: id });
    assert.equal(getAiModelDefaults().voice, id);
    setAiProviderDefaults({ text: 'gemini', image: 'gemini', video: 'gemini', voice: 'elevenlabs', music: 'lyria2' });
    assert.equal(getAiModelDefaults().voice, '', 'under ElevenLabs the saved endpoint is not an ElevenLabs model');
  });
});
