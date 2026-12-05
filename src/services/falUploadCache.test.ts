import test from 'node:test';
import assert from 'node:assert/strict';

import { UPLOAD_MAX_AGE_MS, forgetUpload, knownUpload, uploadOnce } from './falUploadCache.ts';
import { MAX_JOB_AGE_MS, requestKey, type LedgerStore } from './providerJobLedger.ts';

const memory = (): LedgerStore => {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); } };
};
const wav = (text: string) => new Blob([text], { type: 'audio/wav' });
const uploader = () => {
  let count = 0;
  return { upload: async () => `https://cdn.example/file-${++count}`, count: () => count };
};

test('the same bytes keep their address, so a retry asks for the same job (APP-393)', async () => {
  const store = memory();
  const up = uploader();
  const first = await uploadOnce(wav('same'), 'account', up.upload, store);
  const retry = await uploadOnce(wav('same'), 'account', up.upload, store);
  assert.equal(retry, first);
  assert.equal(up.count(), 1);
  assert.equal(requestKey('fal', 'm', { audio_url: retry }), requestKey('fal', 'm', { audio_url: first }));
});

test('other bytes, another account, an old or a forgotten address are uploaded again', async () => {
  const store = memory();
  const up = uploader();
  let time = 1_000;
  const now = () => time;
  const first = await uploadOnce(wav('same'), 'account', up.upload, store, now);
  assert.notEqual(await uploadOnce(wav('different'), 'account', up.upload, store, now), first);
  assert.notEqual(await uploadOnce(wav('same'), 'other account', up.upload, store, now), first);
  forgetUpload(first, store, time);
  const second = await uploadOnce(wav('same'), 'account', up.upload, store, now);
  assert.notEqual(second, first);
  time += MAX_JOB_AGE_MS + 1;
  assert.equal(await uploadOnce(wav('same'), 'account', up.upload, store, now), second, 'the address outlives the job');
  time += UPLOAD_MAX_AGE_MS - MAX_JOB_AGE_MS;
  assert.notEqual(await uploadOnce(wav('same'), 'account', up.upload, store, now), second);
  assert.equal(up.count(), 5);
});

test('a known address can be asked for without uploading (APP-412)', async () => {
  const store = memory();
  assert.equal(await knownUpload(wav('k'), 'account', store), null);
  const url = await uploadOnce(wav('k'), 'account', uploader().upload, store);
  assert.equal(await knownUpload(wav('k'), 'account', store), url);
  assert.equal(await knownUpload(wav('k'), 'another', store), null);
});

test('a failed upload is not remembered, and the account key is not stored', async () => {
  const store = memory();
  await assert.rejects(uploadOnce(wav('x'), 'secret-account-key', async () => { throw new Error('offline'); }, store));
  const url = await uploadOnce(wav('x'), 'secret-account-key', async () => 'https://cdn.example/ok', store);
  assert.equal(url, 'https://cdn.example/ok');
  assert.ok(!String(store.getItem('fal_uploads_v1')).includes('secret-account-key'));
});
