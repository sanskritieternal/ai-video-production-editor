// The process that holds the local voice model (research A3). It runs apart from the app's main process, so a long synthesis cannot block
// the window and a crash of the native library takes down only this process; the app starts it when a clip is wanted and stops it when it
// has been idle for a while (the model takes several hundred MB of memory). Requests come as messages from the parent:
//   { id, type: 'speak', modelDir, voice: { sid, language }, text, speed, threads }  ->  { id, ok: true, bytes, seconds, sampleRate } or { id, ok: false, error }
//   { id, type: 'ping' }                                                             ->  { id, ok: true, engine: 'sherpa-onnx-node' } or { id, ok: false, error }
//   { id, type: 'embed', modelDir, clips: [{ samples, rate }], threads }               ->  { id, ok: true, embeddings: [Float32Array | null] }   (a fingerprint of each voice)
//   { id, type: 'diarize', modelDir, samples, rate, numSpeakers, threshold, threads }  ->  { id, ok: true, segments: [{ start, end, speaker }], sampleRate }
//   { id, type: 'transcribe', modelDir, samples, rate, language, threads }             ->  { id, ok: true, text, lang }   (what Whisper hears in up to 30 s; no per-word times)
// The voice model, the speaker models and the transcription model are asked of different worker processes (the app starts one each); this file serves both.
const path = require('node:path');
const { encodeWav16 } = require('./local-voice-core');

let sherpa = null;
const loaded = new Map();

const loadLibrary = () => {
  if (sherpa) return sherpa;
  // The native library is a package of its own, not part of the app's bundle (it sits next to the app, unpacked).
  // eslint-disable-next-line global-require, import/no-unresolved
  sherpa = require('sherpa-onnx-node');
  return sherpa;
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
const recognizerFor = (modelDir, language, threads) => {
  const key = `${modelDir}|${language}|${threads}`;
  if (recognizer && recognizerKey === key) return recognizer;
  recognizer = null; // the old one is released before the new one loads, so two are never held at once
  recognizer = new (loadLibrary().OfflineRecognizer)({
    featConfig: { sampleRate: 16000, featureDim: 80 },
    modelConfig: {
      whisper: { encoder: path.join(modelDir, 'base-encoder.int8.onnx'), decoder: path.join(modelDir, 'base-decoder.int8.onnx'), language, task: 'transcribe', tailPaddings: -1 },
      tokens: path.join(modelDir, 'base-tokens.txt'), numThreads: threads, debug: false, provider: 'cpu',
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
      const model = diarizerFor(String(message.modelDir), threads, clustering);
      const samples = resample(message.samples, message.rate, model.sampleRate);
      const segments = model.process(samples).map((segment) => ({ start: segment.start, end: segment.end, speaker: segment.speaker }));
      return { id, ok: true, segments, sampleRate: model.sampleRate };
    }
    if (type === 'transcribe') {
      const threads = Number.isInteger(message.threads) && message.threads > 0 && message.threads <= 12 ? message.threads : 2;
      const model = recognizerFor(String(message.modelDir), typeof message.language === 'string' ? message.language : '', threads);
      const stream = model.createStream();
      stream.acceptWaveform({ samples: message.samples, sampleRate: message.rate });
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

module.exports = { handle, cleanTranscript };
