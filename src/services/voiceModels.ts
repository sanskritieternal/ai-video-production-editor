// Voice models the editor can use once it can add them (a local voice engine, or a server of your own).
// This release only SHOWS the list, with each model's licence and what it needs; nothing is downloaded or run yet.
// Pure data and filters, so the Voice page, the agent tools and the tests all read the same list.
//
// Where the entries come from: the README, licence files and model cards of VoiceStudio, voxwell, Mirli (Soundbox) and
// hildegard as they stood on 2026-11-21 (see future-improve/voice-repos-research.md). They are NOT checked against the
// models themselves. Hardware notes are the projects' own figures, often measured on a much bigger graphics card than a
// GTX 1050 Ti. Read the model's own card before using it for client work: licences change, and several of these
// models carry terms beyond the main licence (for example an audio tokenizer with its own terms).

export const VOICE_MODELS_CHECKED = '2026-11-21';

export type VoiceModelTask = 'speak' | 'clone' | 'design' | 'convert' | 'transcribe' | 'translate' | 'speakers';
export const VOICE_MODEL_TASK_LABELS: Record<VoiceModelTask, string> = {
  speak: 'Speaks text',
  clone: 'Clones a voice',
  design: 'Voice from a description',
  convert: 'Changes a recording\'s voice',
  transcribe: 'Speech to text',
  translate: 'Translates text',
  speakers: 'Tells speakers apart',
};

/** yes: commercial use is allowed. conditional: allowed with limits (revenue cap, credit, gated, copyleft). no: personal use only, or unclear. */
export type CommercialUse = 'yes' | 'conditional' | 'no';
export const COMMERCIAL_LABELS: Record<CommercialUse, string> = {
  yes: 'Commercial use OK',
  conditional: 'Conditions apply',
  no: 'Personal use only',
};

/** The languages this editor is mainly used in: Hindi, Gujarati and German. */
export type CoreLanguage = 'hi' | 'gu' | 'de';
export const CORE_LANGUAGE_LABELS: Record<CoreLanguage, string> = { hi: 'Hindi', gu: 'Gujarati', de: 'German' };

export type VoiceModel = {
  id: string;
  name: string;
  tasks: VoiceModelTask[];
  /** Languages that matter here, in words. */
  languages: string;
  /** Of Hindi, Gujarati and German, the ones the projects say it handles. Empty: not confirmed. */
  covers: CoreLanguage[];
  licence: string;
  commercial: CommercialUse;
  /** What to know before using it. */
  note?: string;
  /** Hardware, in words (the projects' own figures). */
  hardware: string;
  /** Video memory the projects name as needed (GB); 0 or missing with cpuOk when it runs on the processor. */
  minVramGb?: number;
  cpuOk?: boolean;
  /** Hugging Face repository, where the projects name one. */
  source?: string;
  /** Run and heard by us on this computer. Always false for now. */
  verified: boolean;
};

export const VOICE_MODELS: VoiceModel[] = [
  // ---- commercial use allowed
  {
    id: 'kokoro-82m', name: 'Kokoro 82M', tasks: ['speak'], languages: 'English, Spanish, French, Hindi, Italian, Portuguese, Chinese (stock voices, no cloning)', covers: ['hi'],
    licence: 'Apache-2.0', commercial: 'yes', hardware: 'About 0.6 GB; runs on a processor', minVramGb: 0, cpuOk: true, source: 'hexgrad/Kokoro-82M', verified: false,
    note: 'Small and fast. Some languages need eSpeak-ng installed (Mirli reports this on Windows).',
  },
  {
    id: 'chatterbox-multilingual', name: 'Chatterbox Multilingual', tasks: ['speak', 'clone', 'convert'], languages: '22–23 languages including Hindi and German; no Gujarati', covers: ['hi', 'de'],
    licence: 'MIT', commercial: 'yes', hardware: 'About 3–6 GB of video memory (the projects disagree); slow on a processor', minVramGb: 3, cpuOk: true, source: 'ResembleAI/chatterbox', verified: false,
    note: 'Its output carries an invisible watermark. voxwell\'s docs say the upstream project was retired in August 2026, so no fixes are coming.',
  },
  {
    id: 'chatterbox-turbo', name: 'Chatterbox Turbo', tasks: ['speak', 'clone'], languages: 'English only', covers: [],
    licence: 'MIT', commercial: 'yes', hardware: 'About 1.8 GB measured on an RTX 5080 (Mirli)', minVramGb: 2, cpuOk: true, verified: false,
    note: 'Cue tags such as [laugh] and [sigh]. Cloning needs a reference clip longer than 5 seconds (voxwell).',
  },
  {
    id: 'qwen3-tts', name: 'Qwen3-TTS (Base 0.6B, VoiceDesign 1.7B)', tasks: ['speak', 'clone', 'design'], languages: '10 languages including German; no Hindi or Gujarati', covers: ['de'],
    licence: 'Apache-2.0', commercial: 'yes', hardware: 'About 4 GB (Base) and 8 GB (VoiceDesign); loads in bfloat16, which older cards such as the GTX 1050 Ti lack', minVramGb: 4, cpuOk: true, verified: false,
  },
  {
    id: 'parler-tts-mini', name: 'Parler-TTS Mini v1', tasks: ['design'], languages: 'English only', covers: [],
    licence: 'Apache-2.0', commercial: 'yes', hardware: 'About 1.5–3 GB', minVramGb: 2, cpuOk: true, source: 'parler-tts/parler-tts-mini-v1', verified: false,
    note: 'Describe a voice in words and it speaks in it.',
  },
  {
    id: 'voxcpm2', name: 'VoxCPM2', tasks: ['speak', 'clone', 'design'], languages: '30 languages including Hindi and German; no Gujarati', covers: ['hi', 'de'],
    licence: 'Apache-2.0', commercial: 'yes', hardware: 'About 8 GB upstream (Mirli estimates 3.6 GB); on a processor it takes minutes per sentence', minVramGb: 8, cpuOk: false, source: 'openbmb/VoxCPM2', verified: false,
    note: 'Streams its first audio in about a fifth of a second on a big card (Mirli).',
  },
  {
    id: 'cosyvoice3', name: 'Fun-CosyVoice3 0.5B', tasks: ['speak', 'clone', 'convert'], languages: 'Chinese, English, Japanese, Korean, German, Spanish, French, Italian, Russian, Cantonese; no Hindi', covers: ['de'],
    licence: 'Apache-2.0', commercial: 'yes', hardware: 'About 4 GB (a 4-bit version is about 0.9 GB)', minVramGb: 4, cpuOk: true, verified: false,
    note: 'Can also re-say a recording in another voice while keeping its timing.',
  },
  {
    id: 'moss-tts-nano', name: 'MOSS-TTS-Nano 100M', tasks: ['speak', 'clone'], languages: '20 languages; no Hindi', covers: [],
    licence: 'Apache-2.0', commercial: 'yes', hardware: 'About 0.4–0.6 GB; real-time on a processor', minVramGb: 0, cpuOk: true, verified: false,
  },
  {
    id: 'meanvc2', name: 'MeanVC2', tasks: ['convert'], languages: 'Any (it keeps the words and changes the voice)', covers: ['hi', 'gu', 'de'],
    licence: 'Apache-2.0', commercial: 'yes', hardware: 'About 1.5 GB', minVramGb: 2, cpuOk: true, verified: false,
    note: 'Not yet run by Mirli either. An idea to test: speak a line with a stock Gujarati voice, then change it to a character\'s voice.',
  },
  {
    id: 'miocodec', name: 'MioCodec', tasks: ['convert'], languages: 'Any (it keeps the words and changes the voice)', covers: ['hi', 'gu', 'de'],
    licence: 'MIT', commercial: 'yes', hardware: 'About 0.7 GB', minVramGb: 1, cpuOk: true, verified: false,
    note: 'Not yet run by Mirli either.',
  },
  {
    id: 'faster-whisper-small', name: 'Whisper small (faster-whisper)', tasks: ['transcribe'], languages: 'About 100 languages including Hindi, Gujarati and German', covers: ['hi', 'gu', 'de'],
    licence: 'MIT', commercial: 'yes', hardware: 'Under 1 GB; on a GTX 1050 Ti or a processor use int8 (float16 needs a newer card)', minVramGb: 0, cpuOk: true, source: 'Systran/faster-whisper-small', verified: false,
    note: 'Gives the time of every word.',
  },
  {
    id: 'qwen3-asr', name: 'Qwen3-ASR 0.6B', tasks: ['transcribe'], languages: '30 languages including Hindi and German; no Gujarati', covers: ['hi', 'de'],
    licence: 'Apache-2.0', commercial: 'yes', hardware: 'About 2 GB', minVramGb: 2, cpuOk: true, verified: false,
    note: 'Gives the text only, not the time of each word (Mirli).',
  },
  {
    id: 'sherpa-diarization', name: 'Speaker labels (sherpa-onnx: pyannote segmentation 3.0 + 3D-Speaker CAM++)', tasks: ['speakers'], languages: 'Any', covers: ['hi', 'gu', 'de'],
    licence: 'MIT and Apache-2.0', commercial: 'yes', hardware: 'About 35 MB; runs on a processor', minVramGb: 0, cpuOk: true, verified: false,
    note: 'It sometimes merges two similar voices into one speaker (voxwell).',
  },
  {
    id: 'm2m100-418m', name: 'M2M100 418M', tasks: ['translate'], languages: '100 languages including Hindi, Gujarati and German', covers: ['hi', 'gu', 'de'],
    licence: 'MIT', commercial: 'yes', hardware: 'About 1.7 GB', minVramGb: 2, cpuOk: true, verified: false,
    note: 'Modest quality. The text provider you already use in Settings may translate better.',
  },
  // ---- conditions apply
  {
    id: 'supertonic-3', name: 'Supertonic 3', tasks: ['speak'], languages: '31 languages including Hindi (preset voices, no cloning)', covers: ['hi'],
    licence: 'OpenRAIL-M', commercial: 'conditional', hardware: 'About 0.4 GB; runs on a processor', minVramGb: 0, cpuOk: true, verified: false,
    note: 'OpenRAIL-M allows use but carries use restrictions you must pass on. Read them first.',
  },
  {
    id: 'pocket-tts', name: 'PocketTTS (Kyutai)', tasks: ['speak', 'clone'], languages: 'English, French, German, Portuguese, Italian, Spanish; no Hindi or Gujarati', covers: ['de'],
    licence: 'CC-BY-4.0, gated on Hugging Face', commercial: 'conditional', hardware: 'About 0.1 GB; runs on a processor', minVramGb: 0, cpuOk: true, verified: false,
    note: 'You must credit the authors, and downloading needs a Hugging Face account that has accepted its terms.',
  },
  {
    id: 'indextts2', name: 'IndexTTS 2 / 2.5', tasks: ['speak', 'clone'], languages: 'Mainly Chinese and English', covers: [],
    licence: 'bilibili Model Use License', commercial: 'conditional', hardware: 'About 3–4.2 GB', minVramGb: 3, cpuOk: true, verified: false,
    note: 'Graded emotion control. The licence changes above a number of users; read it.',
  },
  {
    id: 'seed-vc', name: 'Seed-VC', tasks: ['convert'], languages: 'Any (it keeps the words and changes the voice)', covers: ['hi', 'gu', 'de'],
    licence: 'GPL-3.0', commercial: 'conditional', hardware: 'About 2.5 GB', minVramGb: 3, cpuOk: true, verified: false,
    note: 'GPL-3.0 allows commercial use if you share your changes under the same licence, as this app does. Not yet run by Mirli.',
  },
  // ---- personal use only
  {
    id: 'omnivoice', name: 'OmniVoice (PyTorch and 4-bit GGUF)', tasks: ['speak', 'clone', 'design'], languages: '646 languages, including Hindi (117 hours of training speech) and Gujarati (91 hours)', covers: ['hi', 'gu', 'de'],
    licence: 'CC-BY-NC weights, plus Higgs Audio 2 and Llama 3 terms', commercial: 'no', source: 'k2-fsa/OmniVoice', verified: false,
    hardware: 'The PyTorch version needs about 6 GB; the 4-bit GGUF version is about 659 MB and runs slowly on a processor', minVramGb: 6, cpuOk: true,
    note: 'The only open model found here that clones Gujarati. Its weights are non-commercial: use it for personal projects only.',
  },
  {
    id: 'nllb-200', name: 'NLLB-200 600M', tasks: ['translate'], languages: '200 languages', covers: ['hi', 'gu', 'de'],
    licence: 'CC-BY-NC-4.0', commercial: 'no', hardware: 'About 2.5 GB', minVramGb: 3, cpuOk: true, verified: false,
    note: 'Non-commercial.',
  },
  {
    id: 'fish-audio-s2-pro', name: 'Fish Audio S2 Pro', tasks: ['speak', 'clone'], languages: 'Several', covers: [],
    licence: 'Research only', commercial: 'no', hardware: 'About 3 GB', minVramGb: 3, cpuOk: false, verified: false,
    note: 'Needs a written transcript of every reference clip.',
  },
  {
    id: 'vevo2', name: 'Vevo2', tasks: ['speak', 'clone'], languages: 'Several', covers: [],
    licence: 'CC-BY-NC-ND', commercial: 'no', hardware: 'About 4 GB', minVramGb: 4, cpuOk: false, verified: false,
    note: 'Non-commercial and no derivatives.',
  },
  {
    id: 'breeze-tts-2', name: 'BreezeTTS 2', tasks: ['speak', 'clone', 'design'], languages: 'English and Chinese', covers: [],
    licence: 'Non-commercial', commercial: 'no', hardware: 'About 7 GB', minVramGb: 7, cpuOk: false, verified: false,
  },
];

export type VoiceModelFilter = {
  query?: string;
  task?: VoiceModelTask | 'all';
  /** 'commercial' keeps only models whose licence allows commercial use outright; 'allowed' also keeps those with conditions. */
  use?: 'all' | 'commercial' | 'allowed';
  /** Only models that handle this language (Hindi, Gujarati or German). */
  language?: CoreLanguage;
  /** Only models whose projects name at most this much video memory (GB). Their estimate, often from a bigger card. */
  fitsGb?: number;
  /** Only models the projects say can run on a processor (maybe slowly). */
  cpuOnly?: boolean;
};

export const filterVoiceModels = (filter: VoiceModelFilter = {}, models: VoiceModel[] = VOICE_MODELS): VoiceModel[] => {
  const query = (filter.query || '').trim().toLowerCase();
  return models.filter((model) => {
    if (filter.task && filter.task !== 'all' && !model.tasks.includes(filter.task)) return false;
    if (filter.language && !model.covers.includes(filter.language)) return false;
    if (filter.use === 'commercial' && model.commercial !== 'yes') return false;
    if (filter.use === 'allowed' && model.commercial === 'no') return false;
    if (filter.cpuOnly && !model.cpuOk) return false;
    if (typeof filter.fitsGb === 'number' && !((model.minVramGb ?? Infinity) <= filter.fitsGb)) return false;
    if (!query) return true;
    return [model.name, model.languages, model.licence, model.note || '', model.tasks.map((task) => VOICE_MODEL_TASK_LABELS[task]).join(' ')].some((part) => part.toLowerCase().includes(query));
  });
};
