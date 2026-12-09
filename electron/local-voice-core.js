// The local voice engine's pure parts (research A3): the voices of the Kokoro model, what a request may hold, how a speed is
// worked out, how the sound is written as a WAV file, and whether the model is on disk. No Electron, no model, so it runs under node's test
// runner; the process that holds the model is local-voice-worker.js and the part that talks to the app is local-voice.js.
const fs = require('node:fs');
const crypto = require('node:crypto');
const path = require('node:path');

/** The one model this engine installs. Apache-2.0 (the model) with the espeak-ng data it needs for Hindi (GPL-3.0, like the editor). */
const KOKORO = Object.freeze({
  id: 'kokoro-int8-multi-lang-v1_0',
  label: 'Kokoro, English and Hindi (offline)',
  url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-int8-multi-lang-v1_0.tar.bz2',
  archive: 'kokoro-int8-multi-lang-v1_0.tar.bz2',
  bytes: 132353410,
  // The digest GitHub lists for the file, checked against the file when it is downloaded.
  sha256: '72c347230107ef8a31098ec4d468a605244beef5f1ed00db97efa13518800653',
  licence: 'Apache-2.0',
  files: ['model.int8.onnx', 'voices.bin', 'tokens.txt', 'lexicon-us-en.txt', 'lexicon-zh.txt'],
  dirs: ['dict', 'espeak-ng-data'],
  /** Space wanted on the drive before installing: the download, the unpacked model and some room. */
  needBytes: 700 * 1024 * 1024,
});

/**
 * The models for "who speaks" (research D8) and "does a voice stay the same" (B4): pyannote segmentation 3.0 (MIT) cuts a recording into
 * speaker turns, WeSpeaker CAM++ trained on VoxCeleb (CC-BY-4.0) turns a stretch of speech into a 192-number fingerprint. Two files from
 * the official sherpa-onnx releases. GitHub lists no digest for the older segmentation file, so its checksum is the one measured when it
 * was first downloaded (2026-11-27); the embedding file's is the one GitHub publishes.
 */
const SPEAKER = Object.freeze({
  id: 'speaker-models-v1',
  label: 'Speaker tools (offline): who speaks, and whether a voice stays the same',
  bytes: 6958444 + 29281636,
  items: Object.freeze([
    Object.freeze({
      name: 'sherpa-onnx-pyannote-segmentation-3-0.tar.bz2', kind: 'tar', strip: false, bytes: 6958444,
      url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-segmentation-models/sherpa-onnx-pyannote-segmentation-3-0.tar.bz2',
      sha256: '24615ee884c897d9d2ba09bb4d30da6bb1b15e685065962db5b02e76e4996488',
    }),
    Object.freeze({
      name: 'wespeaker_en_voxceleb_CAM++.onnx', kind: 'file', bytes: 29281636,
      url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-recongition-models/wespeaker_en_voxceleb_CAM%2B%2B.onnx',
      sha256: '7acd352a0372de23ce49379b02864833b7f3f501b4ea25248fc977389f08e5fc',
    }),
  ]),
  licence: 'MIT (segmentation) and CC-BY-4.0 (speaker embedding, trained on VoxCeleb)',
  files: ['sherpa-onnx-pyannote-segmentation-3-0/model.onnx', 'wespeaker_en_voxceleb_CAM++.onnx'],
  dirs: [],
  needBytes: 200 * 1024 * 1024,
});

/**
 * Whisper (multilingual, int8) for the offline transcription (research E2), in three sizes from the official sherpa-onnx ASR release. Only the
 * int8 files are kept (the archives also hold full-size files, three times the size). GitHub lists no digest for them, so each checksum is the one
 * measured when it was first downloaded (2026-11-27). The models give no time for each word. Base reads English well and Hindi not at all; small reads
 * Hindi in Devanagari with mistakes; turbo repeated itself on Hindi (see the results in the research file). They are read by sherpa-onnx 2.x (see local-voice-worker.js).
 */
const makeWhisper = (key, { label, bytes, sha256, needBytes, note }) => Object.freeze({
  id: `whisper-${key}-int8-v1`,
  key,
  label,
  note,
  bytes,
  items: Object.freeze([
    Object.freeze({
      name: `sherpa-onnx-whisper-${key}.tar.bz2`, kind: 'tar', strip: true, bytes,
      url: `https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-${key}.tar.bz2`,
      sha256,
      // Only these are unpacked.
      members: Object.freeze([`sherpa-onnx-whisper-${key}/${key}-encoder.int8.onnx`, `sherpa-onnx-whisper-${key}/${key}-decoder.int8.onnx`, `sherpa-onnx-whisper-${key}/${key}-tokens.txt`]),
    }),
  ]),
  licence: 'MIT (OpenAI Whisper)',
  files: Object.freeze([`${key}-encoder.int8.onnx`, `${key}-decoder.int8.onnx`, `${key}-tokens.txt`]),
  /** The file names the recogniser is built from, inside the model's folder. */
  whisper: Object.freeze({ encoder: `${key}-encoder.int8.onnx`, decoder: `${key}-decoder.int8.onnx`, tokens: `${key}-tokens.txt` }),
  dirs: Object.freeze([]),
  needBytes,
});

const WHISPER_MODELS = Object.freeze({
  base: makeWhisper('base', { label: 'Whisper base', bytes: 207557382, sha256: '911b2083efd7c0dca2ac3b358b75222660dc09fb716d64fbfc417ba6c99ff3de', needBytes: 600 * 1024 * 1024, note: 'The fastest (about a fifth of the recording\'s length on a laptop). English is read well. Other languages come out in the wrong letters or with the wrong words: Hindi is not usable.' }),
  small: makeWhisper('small', { label: 'Whisper small', bytes: 639387718, sha256: '486a46afbb7ba798507190ffe02fea2dd726049af212e774537efac6afb210a6', needBytes: 1400 * 1024 * 1024, note: 'About as long as the recording on a laptop, and about 1 GB of memory. English is read well. Hindi comes out in Devanagari and is readable, with about one letter in six wrong on clean synthetic voices and about one in four on real speakers; Gujarati speech is not read: in a test of 10 real sentences nine came out as one word repeated, so pick another provider for Gujarati. The model to use for Hindi.' }),
  turbo: makeWhisper('turbo', { label: 'Whisper turbo', bytes: 563790207, sha256: 'b11acbbcd660b44a8e0df33724feb5aaa709cf65668f2823d59f656312544f22', needBytes: 1800 * 1024 * 1024, note: 'The slowest (two to five times the recording\'s length on a laptop) and about 3 GB of memory. English is read as well as with small. In the tests Hindi repeated one syllable until it ran out, so use small for Hindi.' }),
});
/** The first model, kept under its old name. */
const WHISPER = WHISPER_MODELS.base;

/**
 * Tesseract's small language files (tessdata_fast) for the offline OCR of scanned PDFs (3.2.123): English, Hindi and Gujarati, 6.6 MB in all, Apache-2.0.
 * They are pinned to a commit of github.com/tesseract-ocr/tessdata_fast (2024-08-01), so the bytes cannot change under the checksum; GitHub lists no digest, so
 * each checksum is the one measured when the file was first downloaded (2026-11-27). All three are read together: on a clean scan of each language the
 * three together read as well as each alone.
 */
const TESSDATA_COMMIT = '87416418657359cb625c412a48b6e1d6d41c29bd';
const tessdata = (code, bytes, sha256) => Object.freeze({
  name: `${code}.traineddata`, kind: 'file', bytes,
  url: `https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/${TESSDATA_COMMIT}/${code}.traineddata`,
  sha256,
});
const OCR = Object.freeze({
  id: 'ocr-tessdata-fast-v1',
  label: 'Offline OCR for scanned PDFs (English, Hindi, Gujarati)',
  bytes: 4113088 + 1122751 + 1418394,
  items: Object.freeze([
    tessdata('eng', 4113088, '7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2'),
    tessdata('hin', 1122751, '4c73ffc59d497c186b19d1e90f5d721d678ea6b2e277b719bee4e2af12271825'),
    tessdata('guj', 1418394, 'fa69658614b4946a9afae8853d67e0689838803dfa3d12c2e35ec53ee6f8df34'),
  ]),
  licence: 'Apache-2.0 (Tesseract and its language data)',
  files: Object.freeze(['eng.traineddata', 'hin.traineddata', 'guj.traineddata']),
  dirs: Object.freeze([]),
  needBytes: 100 * 1024 * 1024,
});
/** The languages the OCR reads together. */
const OCR_LANGUAGES = 'eng+hin+guj';

// The ids are the model's own table (id2speaker, read from the model file). English and Hindi only: the other languages of the model are
// not offered because nobody has listened to them here.
const ENGLISH = [
  ['af_alloy', 0], ['af_aoede', 1], ['af_bella', 2], ['af_heart', 3], ['af_jessica', 4], ['af_kore', 5], ['af_nicole', 6], ['af_nova', 7], ['af_river', 8], ['af_sarah', 9], ['af_sky', 10],
  ['am_adam', 11], ['am_echo', 12], ['am_eric', 13], ['am_fenrir', 14], ['am_liam', 15], ['am_michael', 16], ['am_onyx', 17], ['am_puck', 18], ['am_santa', 19],
  ['bf_alice', 20], ['bf_emma', 21], ['bf_isabella', 22], ['bf_lily', 23], ['bm_daniel', 24], ['bm_fable', 25], ['bm_george', 26], ['bm_lewis', 27],
];
const HINDI = [['hf_alpha', 31], ['hf_beta', 32], ['hm_omega', 33], ['hm_psi', 34]];

const titleCase = (word) => word.charAt(0).toUpperCase() + word.slice(1);
const ACCENTS = { a: 'American English', b: 'British English', h: 'Hindi' };

const makeVoice = ([name, sid], language) => ({
  id: name,
  sid,
  language,
  locale: language === 'hi' ? 'hi-IN' : name.startsWith('b') ? 'en-GB' : 'en-US',
  gender: name.charAt(1) === 'f' ? 'Female' : 'Male',
  label: `${titleCase(name.slice(3))} · ${ACCENTS[name.charAt(0)]} · ${name.charAt(1) === 'f' ? 'Female' : 'Male'}`,
});

const VOICES = Object.freeze([...ENGLISH.map((entry) => makeVoice(entry, 'en')), ...HINDI.map((entry) => makeVoice(entry, 'hi'))].map((voice) => Object.freeze(voice)));
const DEFAULT_VOICE = 'af_heart';
const DEFAULT_HINDI_VOICE = 'hf_alpha';

const voiceById = (id) => VOICES.find((voice) => voice.id === id) || null;

/** The most text one worker call takes (see splitForSpeech, which cuts a longer request into pieces). */
const MAX_TEXT_CHARS = 600;

/** Percent (the Voice page's speed slider, -50 to 100) to the model's speed (0.5 to 2). */
const speedFromRate = (rate) => {
  const value = Number(rate);
  if (!Number.isFinite(value)) return 1;
  return Math.round(Math.max(0.5, Math.min(2, 1 + value / 100)) * 100) / 100;
};

/** A request as the worker needs it, or the sentence that says what is wrong. */
const checkSpeakRequest = (request) => {
  const input = request && typeof request === 'object' ? request : {};
  const text = String(input.text ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return { ok: false, error: 'There is no text to speak.' };
  if ([...text].length > MAX_REQUEST_CHARS) return { ok: false, error: `Text is too long for one local clip (${[...text].length} characters, at most ${MAX_REQUEST_CHARS}).` };
  const voice = voiceById(typeof input.voice === 'string' && input.voice.trim() ? input.voice.trim() : DEFAULT_VOICE);
  if (!voice) return { ok: false, error: `"${String(input.voice).slice(0, 40)}" is not one of the local voices.` };
  return { ok: true, text, voice, speed: speedFromRate(input.rate) };
};

/** Mono 16-bit PCM WAV of float samples (-1 to 1). */
const encodeWav16 = (samples, sampleRate) => {
  const count = samples.length;
  const buffer = Buffer.alloc(44 + count * 2);
  buffer.write('RIFF', 0); buffer.writeUInt32LE(36 + count * 2, 4); buffer.write('WAVE', 8); buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22); buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34); buffer.write('data', 36); buffer.writeUInt32LE(count * 2, 40);
  for (let i = 0; i < count; i += 1) {
    const value = Number.isFinite(samples[i]) ? Math.max(-1, Math.min(1, samples[i])) : 0;
    buffer.writeInt16LE(Math.round(value < 0 ? value * 32768 : value * 32767), 44 + i * 2);
  }
  return buffer;
};

/** The most text one request may hold in all; it is spoken in pieces of at most PIECE_CHARS (the model is slower than real time on a weak PC). */
const MAX_REQUEST_CHARS = 8000;
const PIECE_CHARS = 400;

/** Text cut into pieces at the ends of sentences (. ! ? and the Hindi danda), each at most `limit` characters; a longer sentence is cut at a space. */
const splitForSpeech = (text, limit = PIECE_CHARS) => {
  const sentences = String(text).split(/(?<=[.!?।॥…]["')\]]*)\s+/u).map((part) => part.trim()).filter(Boolean);
  const pieces = [];
  let current = '';
  const flush = () => { if (current) { pieces.push(current); current = ''; } };
  for (const sentence of sentences) {
    if ([...sentence].length > limit) {
      flush();
      let rest = sentence;
      while ([...rest].length > limit) {
        const chars = [...rest];
        const head = chars.slice(0, limit).join('');
        const cut = Math.max(head.lastIndexOf(' '), head.lastIndexOf(','));
        const take = cut > limit * 0.4 ? head.slice(0, cut) : head;
        pieces.push(take.trim());
        rest = rest.slice(take.length).trim();
      }
      if (rest) pieces.push(rest);
    } else if (current && [...current].length + 1 + [...sentence].length > limit) {
      flush();
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  flush();
  return pieces.filter(Boolean);
};

/** One WAV file out of several that encodeWav16 made (all mono 16-bit at the same rate), with a short silence between them. */
const joinWav16 = (wavs, sampleRate, gapMs = 120) => {
  const bodies = wavs.map((wav) => Buffer.from(wav.buffer, wav.byteOffset, wav.byteLength).subarray(44));
  const gap = Buffer.alloc(Math.round((sampleRate * gapMs) / 1000) * 2);
  const parts = [];
  bodies.forEach((body, index) => { if (index > 0) parts.push(gap); parts.push(body); });
  const data = Buffer.concat(parts);
  const header = encodeWav16(new Float32Array(0), sampleRate);
  header.writeUInt32LE(36 + data.length, 4);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
};

const MARKER = '.installed.json';
const modelDirOf = (modelsDir) => path.join(modelsDir, KOKORO.id);

/** What a pack downloads: its items, or, for the voice model's flat description, the one archive it names. */
const packItems = (pack) => pack.items || [{ name: pack.archive, url: pack.url, bytes: pack.bytes, sha256: pack.sha256, kind: 'tar', strip: true }];
const packDirOf = (modelsDir, pack) => path.join(modelsDir, pack.id);

/** Whether a model pack is in the folder, with everything it needs; what is missing otherwise. */
const readPackState = (modelsDir, pack, fsApi = fs) => {
  if (typeof modelsDir !== 'string' || !modelsDir.trim()) return { installed: false, missing: ['a models folder'] };
  const dir = packDirOf(modelsDir, pack);
  const missing = [];
  for (const file of pack.files) {
    try { if (!fsApi.statSync(path.join(dir, file)).isFile()) missing.push(file); } catch { missing.push(file); }
  }
  for (const sub of pack.dirs) {
    try { if (!fsApi.statSync(path.join(dir, sub)).isDirectory()) missing.push(`${sub}/`); } catch { missing.push(`${sub}/`); }
  }
  // The marker is written last, so a folder that was cut short is not mistaken for an installed model.
  try { fsApi.statSync(path.join(dir, MARKER)); } catch { missing.push(MARKER); }
  return { installed: missing.length === 0, missing, dir };
};
const readModelState = (modelsDir, fsApi = fs) => readPackState(modelsDir, KOKORO, fsApi);

const sha256File = (file) => new Promise((resolve, reject) => {
  const hash = crypto.createHash('sha256');
  const stream = fs.createReadStream(file);
  stream.on('data', (chunk) => hash.update(chunk));
  stream.on('error', reject);
  stream.on('end', () => resolve(hash.digest('hex')));
});

/** How the language of a voice reaches the model: Hindi needs its own phonemes, English the default. */
const langOf = (voice) => (voice.language === 'hi' ? 'hi' : 'en');

module.exports = {
  KOKORO, SPEAKER, WHISPER, WHISPER_MODELS, OCR, OCR_LANGUAGES, VOICES, DEFAULT_VOICE, DEFAULT_HINDI_VOICE, MAX_TEXT_CHARS, MAX_REQUEST_CHARS, PIECE_CHARS, MARKER,
  voiceById, speedFromRate, checkSpeakRequest, encodeWav16, splitForSpeech, joinWav16, modelDirOf, readModelState, readPackState, packItems, packDirOf, sha256File, langOf,
};
