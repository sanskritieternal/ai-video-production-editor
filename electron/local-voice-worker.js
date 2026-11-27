// The process that holds the local voice model (research A3). It runs apart from the app's main process, so a long synthesis cannot block
// the window and a crash of the native library takes down only this process; the app starts it when a clip is wanted and stops it when it
// has been idle for a while (the model takes several hundred MB of memory). Requests come as messages from the parent:
//   { id, type: 'speak', modelDir, voice: { sid, language }, text, speed, threads }  ->  { id, ok: true, bytes, seconds, sampleRate } or { id, ok: false, error }
//   { id, type: 'ping' }                                                             ->  { id, ok: true, engine: 'sherpa-onnx-node' } or { id, ok: false, error }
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

module.exports = { handle };
