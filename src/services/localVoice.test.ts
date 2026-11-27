import test from 'node:test';
import assert from 'node:assert/strict';
import {
  gigabytes, installBlocker, isLocalVoiceId, lastLocalSpeed, localSpeed, localVoiceForLanguage, localVoiceLocale, megabytes, noteLocalSpeed,
  progressText, speedNote, type LocalVoiceStatus,
} from './localVoice.ts';

const model = { id: 'kokoro', label: 'Kokoro', bytes: 132353410, sha256: 'x', url: 'https://github.com/x', licence: 'Apache-2.0', needBytes: 700 * 1048576 };
const voices: LocalVoiceStatus['voices'] = [
  { id: 'af_heart', label: 'Heart · American English · Female', language: 'en', locale: 'en-US', gender: 'Female' },
  { id: 'bm_george', label: 'George · British English · Male', language: 'en', locale: 'en-GB', gender: 'Male' },
  { id: 'hf_alpha', label: 'Alpha · Hindi · Female', language: 'hi', locale: 'hi-IN', gender: 'Female' },
  { id: 'hm_omega', label: 'Omega · Hindi · Male', language: 'hi', locale: 'hi-IN', gender: 'Male' },
];
const status = { voices, defaultVoice: 'af_heart', defaultHindiVoice: 'hf_alpha' };

test('sizes are written in plain units', () => {
  assert.equal(megabytes(132353410), '126 MB');
  assert.equal(megabytes(10), '1 MB');
  assert.equal(gigabytes(4.4 * 1073741824), '4.4 GB');
});

test('the progress line says what is happening', () => {
  assert.equal(progressText(null), '');
  assert.equal(progressText({ phase: 'download', modelId: 'k', received: 66176705, total: 132353410 }), 'Downloading 63 MB of 126 MB (50%)');
  assert.equal(progressText({ phase: 'download', modelId: 'k', received: 5242880 }), 'Downloading 5 MB');
  assert.match(progressText({ phase: 'verify', modelId: 'k' }), /checksum/);
  assert.match(progressText({ phase: 'unpack', modelId: 'k' }), /Unpacking/);
  assert.equal(progressText({ phase: 'done', modelId: 'k' }), 'Installed.');
  assert.equal(progressText({ phase: 'error', modelId: 'k', error: 'No room.' }), 'No room.');
  assert.equal(progressText({ phase: 'error', modelId: 'k', canceled: true }), 'Canceled.');
});

test('the install button is stopped by a running install or too little room', () => {
  assert.equal(installBlocker({ freeBytes: 50 * 1073741824, model, installing: false }), null);
  assert.equal(installBlocker({ freeBytes: null, model, installing: false }), null, 'unknown room does not stop it');
  assert.match(installBlocker({ freeBytes: 100 * 1048576, model, installing: false }) || '', /needs about 700 MB/);
  assert.equal(installBlocker({ freeBytes: 50 * 1073741824, model, installing: true }), 'The install is running.');
});

test('the speed slider maps to the model speed like the desktop side does', () => {
  assert.equal(localSpeed(0), 1);
  assert.equal(localSpeed(20), 1.2);
  assert.equal(localSpeed(-80), 0.5);
  assert.equal(localSpeed(500), 2);
  assert.equal(localSpeed(Number.NaN), 1);
});

test('a voice id says its language', () => {
  assert.equal(localVoiceLocale('af_heart'), 'en-US');
  assert.equal(localVoiceLocale('bm_george'), 'en-GB');
  assert.equal(localVoiceLocale('hf_alpha'), 'hi-IN');
  assert.equal(localVoiceLocale('hi-IN-SwaraNeural'), '');
  assert.equal(localVoiceLocale('Kore'), '');
  assert.equal(isLocalVoiceId('hm_omega'), true);
  assert.equal(isLocalVoiceId('en-US-AriaNeural'), false);
  assert.equal(isLocalVoiceId(''), false);
});

test('Hindi text gets a Hindi voice and English text an English one, keeping the chosen voice when it fits', () => {
  assert.equal(localVoiceForLanguage(status, 'hi', 'af_heart'), 'hf_alpha');
  assert.equal(localVoiceForLanguage(status, 'hi', 'hm_omega'), 'hm_omega');
  assert.equal(localVoiceForLanguage(status, 'en', 'hm_omega'), 'af_heart');
  assert.equal(localVoiceForLanguage(status, 'en', 'bm_george'), 'bm_george');
  assert.equal(localVoiceForLanguage(status, 'gu', undefined), 'af_heart', 'a language with no voice falls back to English');
});

test('the cost of a clip is said in plain words', () => {
  assert.equal(speedNote(6.1, 13400), '6.1 s of sound took 13.4 s to make (2.2× slower than real time on this computer).');
  assert.match(speedNote(10, 5000), /faster than real time/);
  assert.equal(speedNote(0, 5000), '');
  assert.equal(speedNote(5, 0), '');
  noteLocalSpeed(2, 5000);
  assert.match(lastLocalSpeed(), /2\.0 s of sound took 5\.0 s/);
  noteLocalSpeed(undefined, undefined);
  assert.equal(lastLocalSpeed(), '');
});
