import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import type { MediaItem } from '../../types.ts';
import { VOICE_MAKER, isVoiceMedia } from './voiceClip.ts';

const require = createRequire(import.meta.url);
const duck = require('../../../electron/export-autoduck.js') as { VOICE_MAKER: RegExp; audioRoleOf: (item: unknown) => string | null };

const item = (extra: Record<string, unknown>) => ({ id: 'a', name: 'A', type: 'audio', url: '', source: 'generated', ...extra }) as unknown as MediaItem;

test('the pacing line and the music lowering use the same list of voice makers', () => {
  assert.equal(VOICE_MAKER.source, duck.VOICE_MAKER.source);
  assert.equal(VOICE_MAKER.flags, duck.VOICE_MAKER.flags);
});

test('a clip is a voice for pacing exactly when the music lowering treats it as one', () => {
  const cases: Array<Record<string, unknown>> = [
    {},
    { generatedBy: 'Voiceover' },
    { generatedBy: 'ElevenLabs' },
    { generatedBy: 'Edge TTS' },
    { generatedBy: 'Lyria music' },
    { generatedBy: '' },
    { wordTimings: [{ word: 'hi', start: 0, end: 1 }] },
    { wordTimings: [] },
    { speechRuns: [{ start: 0, end: 2 }] },
    { type: 'video', generatedBy: 'Voiceover' },
  ];
  for (const extra of cases) {
    const media = item(extra);
    assert.equal(isVoiceMedia(media), duck.audioRoleOf(media) === 'voice', JSON.stringify(extra));
  }
});
