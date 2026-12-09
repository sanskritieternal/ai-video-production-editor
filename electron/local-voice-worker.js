// The process that holds the local voice model (research A3). It runs apart from the app's main process, so a long synthesis cannot block
// the window and a crash of the native library takes down only this process; the app starts it when a clip is wanted and stops it when it
// has been idle for a while (the model takes several hundred MB of memory). Requests come as messages from the parent:
//   { id, type: 'speak', modelDir, voice: { sid, language }, text, speed, threads }  ->  { id, ok: true, bytes, seconds, sampleRate } or { id, ok: false, error }
//   { id, type: 'ping' }                                                             ->  { id, ok: true, engine: 'sherpa-onnx-node' } or { id, ok: false, error }
//   { id, type: 'embed', modelDir, clips: [{ samples, rate }], threads }               ->  { id, ok: true, embeddings: [Float32Array | null] }   (a fingerprint of each voice)
//   { id, type: 'diarize', modelDir, samples, rate, numSpeakers, threshold, threads }  ->  { id, ok: true, segments: [{ start, end, speaker }], sampleRate }
//   { id, type: 'transcribe', modelDir, files, samples, rate, language, threads }      ->  { id, ok: true, text, lang }   (what Whisper hears in up to 30 s; no per-word times)
// The voice model, the speaker models and the transcription model are asked of different worker processes (the app starts one each); this file serves all three.
// Whisper reads on a newer build of the library (sherpa-onnx-node 2.x, installed as @whisper/sherpa-onnx-node: the scope keeps the package from finding the
// native files of the other build next to it, which its own loader would use first): the 1.12.40 build used for the voices and the
// speaker models drops the pieces of a letter that Whisper writes in several tokens, so Hindi came out with half its letters missing (measured 2026-11-27).
const path = require('node:path');
const { encodeWav16 } = require('./local-voice-core');

let sherpa = null;
let sherpaAsr = null;
const loaded = new Map();
/** How a library is found; the tests put a stand-in here. */
let requireLibrary = (name) => require(name); // eslint-disable-line global-require, import/no-dynamic-require

// The two builds have DLLs of the same names (sherpa-onnx-c-api.dll, onnxruntime.dll): once one is loaded into a process, Windows hands the other build's
// native file those DLLs instead of its own, and the native file fails to load. So a worker holds one build only; the app starts a worker for each tool.
const BOTH_BUILDS = 'This worker already holds the other build of the speech library, and the two cannot share a process: the voices and the speaker models run in one worker, the transcription in another.';

const loadLibrary = () => {
  if (sherpa) return sherpa;
  if (sherpaAsr) throw new Error(BOTH_BUILDS);
  // The native library is a package of its own, not part of the app's bundle (it sits next to the app, unpacked).
  sherpa = requireLibrary('sherpa-onnx-node');
  return sherpa;
};

/** The newer build Whisper reads on (see the top of this file). */
const loadAsrLibrary = () => {
  if (sherpaAsr) return sherpaAsr;
  if (sherpa) throw new Error(BOTH_BUILDS);
  sherpaAsr = requireLibrary('@whisper/sherpa-onnx-node');
  return sherpaAsr;
};

/**
 * How many tokens Whisper may write for each second of speech before it is cut off. The library's default is 6, which is enough for English but cuts a
 * Hindi sentence after the first words (a letter of Devanagari takes two or three tokens); the model itself stops at 448 tokens for a 30 s stretch.
 */
const WHISPER_TOKENS_PER_SECOND = 30;

/** The thresholds tried, from the default downward, when a count was asked for and the first answer has fewer speakers. */
const COUNT_LADDER = [0.5, 0.45, 0.4, 0.35, 0.3, 0.25];

/**
 * A count was asked for and the first pass found fewer speakers: try the lower thresholds one by one and keep the result with the most speakers
 * that is not more than asked for. Every pass costs about as much as the first (on a 100 s talk about 50 s), so a pass is only started when it fits
 * in the time left (`budgetMs` from the start); otherwise the best result so far is returned with `stoppedEarly` (APP-542: the six passes after a
 * count of 4 on a 100 s talk ran past the two minutes the worker was given and the whole answer was lost).
 */
const fitSpeakerCount = ({ segments, asked, runAt, firstPassMs = 0, budgetMs = Infinity, now = Date.now }) => {
  const countOf = (list) => new Set(list.map((segment) => segment.speaker)).size;
  let best = segments;
  if (countOf(best) >= asked) return { segments: best, stoppedEarly: false };
  const start = now();
  let longestPass = firstPassMs;
  for (const threshold of COUNT_LADDER) {
    const spent = firstPassMs + (now() - start);
    if (spent + longestPass * 1.15 > budgetMs) return { segments: best, stoppedEarly: true };
    const passStart = now();
    const again = runAt(threshold);
    longestPass = Math.max(longestPass, now() - passStart);
    const found = countOf(again);
    if (found <= asked && found > countOf(best)) best = again;
    if (found === asked) break;
  }
  return { segments: best, stoppedEarly: false };
};

const engineFor = (modelDir, language, threads) => {
  const key = `${modelDir}|${language}|${threads}`;
  if (loaded.has(key)) return loaded.get(key);
  const lib = loadLibrary();
  const file = (name) => path.join(modelDir, name);
  const tts = new lib.OfflineTts({
    model: {
      kokoro: {
        model: file('model.int8.onnx'),
        voices: file('voices.bin'),
        tokens: file('tokens.txt'),
        dataDir: file('espeak-ng-data'),
        dictDir: file('dict'),
        lexicon: [file('lexicon-us-en.txt'), file('lexicon-zh.txt')].join(','),
        // Hindi is phonemised by espeak-ng from its data; English by the lexicon.
        ...(language === 'hi' ? { lang: 'hi' } : {}),
      },
      debug: false,
      numThreads: threads,
      provider: 'cpu',
    },
    maxNumSentences: 1,
  });
  // One language at a time: the other is dropped, so the memory stays near the size of one model.
  loaded.clear();
  loaded.set(key, tts);
  return tts;
};

const SEGMENTATION = ['sherpa-onnx-pyannote-segmentation-3-0', 'model.onnx'];
const EMBEDDING = 'wespeaker_en_voxceleb_CAM++.onnx';
let extractor = null;
let extractorKey = '';
let diarizer = null;
let diarizerKey = '';

const extractorFor = (modelDir, threads) => {
  const key = `${modelDir}|${threads}`;
  if (extractor && extractorKey === key) return extractor;
  extractor = new (loadLibrary().SpeakerEmbeddingExtractor)({ model: path.join(modelDir, EMBEDDING), numThreads: threads, debug: false, provider: 'cpu' });
  extractorKey = key;
  return extractor;
};

const diarizerFor = (modelDir, threads, clustering) => {
  const key = `${modelDir}|${threads}`;
  if (!diarizer || diarizerKey !== key) {
    diarizer = new (loadLibrary().OfflineSpeakerDiarization)({
      segmentation: { pyannote: { model: path.join(modelDir, ...SEGMENTATION) }, numThreads: threads, debug: false, provider: 'cpu' },
      embedding: { model: path.join(modelDir, EMBEDDING), numThreads: threads, debug: false, provider: 'cpu' },
      clustering,
      minDurationOn: 0.2,
      minDurationOff: 0.5,
    });
    diarizerKey = key;
  } else {
    // The models stay loaded; only the clustering (how many speakers, how alike two voices may be and still be one) changes between recordings.
    diarizer.setConfig({ clustering });
  }
  return diarizer;
};

/** What Whisper wrote, without the marker it puts on silence and with the spaces made single. */
const cleanTranscript = (text) => String(text || '').replace(/\[BLANK_AUDIO\]/g, ' ').replace(/\s+/g, ' ').trim();

let recognizer = null;
let recognizerKey = '';
/** `files` names the three files of the model inside its folder (they differ by size: base-encoder.int8.onnx, small-encoder.int8.onnx…). */
const recognizerFor = (modelDir, files, language, threads) => {
  const key = `${modelDir}|${files.encoder}|${language}|${threads}`;
  if (recognizer && recognizerKey === key) return recognizer;
  recognizer = null; // the old one is released before the new one loads, so two are never held at once
  recognizer = new (loadAsrLibrary().OfflineRecognizer)({
    featConfig: { sampleRate: 16000, featureDim: 80 },
    modelConfig: {
      whisper: { encoder: path.join(modelDir, files.encoder), decoder: path.join(modelDir, files.decoder), language, task: 'transcribe', tailPaddings: -1 },
      tokens: path.join(modelDir, files.tokens), numThreads: threads, debug: false, provider: 'cpu',
    },
  });
  recognizerKey = key;
  return recognizer;
};

/** Linear resampling, enough for speech that is only going to be analysed. */
const resample = (samples, from, to) => {
  if (from === to) return samples;
  const count = Math.floor((samples.length * to) / from);
  const out = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const x = (i * from) / to;
    const i0 = Math.floor(x);
    const fraction = x - i0;
    out[i] = samples[i0] * (1 - fraction) + (samples[Math.min(samples.length - 1, i0 + 1)] ?? 0) * fraction;
  }
  return out;
};

const handle = (message) => {
  const { id, type } = message || {};
  try {
    if (type === 'ping') {
      loadLibrary();
      return { id, ok: true, engine: 'sherpa-onnx-node' };
    }
    if (type === 'speak') {
      const threads = Number.isInteger(message.threads) && message.threads > 0 && message.threads <= 12 ? message.threads : 2;
      const tts = engineFor(String(message.modelDir), message.voice.language === 'hi' ? 'hi' : 'en', threads);
      // Electron's V8 refuses the external buffers a native addon would hand back by default ("External buffers are not allowed"), so the samples are copied.
      const audio = tts.generate({ text: String(message.text), sid: message.voice.sid, speed: Number(message.speed) || 1, enableExternalBuffer: false });
      if (!audio || !audio.samples || !audio.samples.length) return { id, ok: false, error: 'The local voice made no sound for this text.' };
      const bytes = encodeWav16(audio.samples, audio.sampleRate);
      return { id, ok: true, bytes: new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength), seconds: audio.samples.length / audio.sampleRate, sampleRate: audio.sampleRate };
    }
    if (type === 'embed') {
      const threads = Number.isInteger(message.threads) && message.threads > 0 && message.threads <= 12 ? message.threads : 2;
      const model = extractorFor(String(message.modelDir), threads);
      const embeddings = [];
      for (const clip of message.clips) {
        const stream = model.createStream();
        stream.acceptWaveform({ sampleRate: clip.rate, samples: clip.samples });
        stream.inputFinished();
        // A copy: Electron's V8 refuses the external buffer the addon would hand back by default.
        embeddings.push(model.isReady(stream) ? Float32Array.from(model.compute(stream, false)) : null);
      }
      return { id, ok: true, embeddings };
    }
    if (type === 'diarize') {
      const threads = Number.isInteger(message.threads) && message.threads > 0 && message.threads <= 12 ? message.threads : 2;
      const clustering = { numClusters: Number.isInteger(message.numSpeakers) && message.numSpeakers > 0 ? message.numSpeakers : -1, threshold: Number.isFinite(message.threshold) ? message.threshold : 0.5 };
      const startedAt = Date.now();
      const model = diarizerFor(String(message.modelDir), threads, clustering);
      const samples = resample(message.samples, message.rate, model.sampleRate);
      const run = () => model.process(samples).map((segment) => ({ start: segment.start, end: segment.end, speaker: segment.speaker }));
      let segments = run();
      const asked = clustering.numClusters > 0 ? clustering.numClusters : 0;
      // Asked for a count, the clustering can still come back with fewer speakers (on a real two-person recording it returned one). Then the
      // thresholds are tried from the default downward, as long as there is time left (APP-542), and the best result is kept.
      let stoppedEarly = false;
      if (asked > 0) {
        const fitted = fitSpeakerCount({
          segments, asked, firstPassMs: Date.now() - startedAt, budgetMs: Number.isFinite(message.budgetMs) ? message.budgetMs : Infinity,
          runAt: (threshold) => { model.setConfig({ clustering: { numClusters: -1, threshold } }); return run(); },
        });
        segments = fitted.segments;
        stoppedEarly = fitted.stoppedEarly;
      }
      return { id, ok: true, segments, sampleRate: model.sampleRate, asked, ...(stoppedEarly ? { stoppedEarly: true } : {}) };
    }
    if (type === 'transcribe') {
      const threads = Number.isInteger(message.threads) && message.threads > 0 && message.threads <= 12 ? message.threads : 2;
      const files = message.files && message.files.encoder && message.files.decoder && message.files.tokens ? message.files : { encoder: 'base-encoder.int8.onnx', decoder: 'base-decoder.int8.onnx', tokens: 'base-tokens.txt' };
      const model = recognizerFor(String(message.modelDir), files, typeof message.language === 'string' ? message.language : '', threads);
      const stream = model.createStream();
      stream.acceptWaveform({ samples: message.samples, sampleRate: message.rate });
      if (typeof stream.setOption === 'function') stream.setOption('max_tokens_per_second', String(WHISPER_TOKENS_PER_SECOND));
      model.decode(stream);
      const result = model.getResult(stream);
      return { id, ok: true, text: cleanTranscript(result.text), lang: String(result.lang || '') };
    }
    return { id, ok: false, error: `Unknown request "${String(type)}".` };
  } catch (error) {
    return { id, ok: false, error: error instanceof Error ? error.message : String(error) };
  }
};

if (process.parentPort) {
  process.parentPort.on('message', (event) => {
    const reply = handle(event.data);
    process.parentPort.postMessage(reply);
  });
}

module.exports = {
  handle,
  cleanTranscript,
  WHISPER_TOKENS_PER_SECOND,
  fitSpeakerCount,
  COUNT_LADDER,
  _test: { setRequire: (fn) => { requireLibrary = fn; sherpa = null; sherpaAsr = null; recognizer = null; recognizerKey = ''; } },
};
