// The offline voice engine in the page (research A3 and A5): what the desktop app reports about it, the words the setup card shows, and the
// choice of a Hindi or English voice. The model itself runs in the desktop app (electron/local-voice*.js); this file has no Electron in it,
// so it runs under node's test runner.

export type LocalVoiceInfo = { id: string; label: string; language: 'en' | 'hi'; locale: string; gender: 'Female' | 'Male' };

export type LocalVoiceStatus = {
  ok: true;
  supported: boolean;
  modelsDir: string;
  /** False while the folder is only the app's suggestion (nothing was chosen or saved yet). */
  folderChosen: boolean;
  installed: boolean;
  missing: string[];
  installing: boolean;
  workerRunning: boolean;
  freeBytes: number | null;
  model: { id: string; label: string; bytes: number; sha256: string; url: string; licence: string; needBytes: number };
  voices: LocalVoiceInfo[];
  defaultVoice: string;
  defaultHindiVoice: string;
};

export type LocalVoiceProgress = {
  phase: 'download' | 'verify' | 'unpack' | 'done' | 'error';
  modelId: string;
  received?: number;
  total?: number;
  error?: string;
  canceled?: boolean;
};

export const megabytes = (bytes: number): string => `${Math.max(1, Math.round(bytes / 1048576))} MB`;
export const gigabytes = (bytes: number): string => `${(bytes / 1073741824).toFixed(1)} GB`;

/** One line of progress for the setup card. */
export const progressText = (progress: LocalVoiceProgress | null): string => {
  if (!progress) return '';
  if (progress.phase === 'download') {
    const total = progress.total || 0;
    const received = progress.received || 0;
    return total > 0 ? `Downloading ${megabytes(received)} of ${megabytes(total)} (${Math.min(100, Math.floor((received / total) * 100))}%)` : `Downloading ${megabytes(received)}`;
  }
  if (progress.phase === 'verify') return 'Checking the download against its published checksum…';
  if (progress.phase === 'unpack') return 'Unpacking the model…';
  if (progress.phase === 'done') return 'Installed.';
  return progress.canceled ? 'Canceled.' : (progress.error || 'The install failed.');
};

/** A sentence for each thing that stops the install button, or null when it can be pressed. */
export const installBlocker = (status: { freeBytes: number | null; model: { needBytes: number }; installing: boolean }): string | null => {
  if (status.installing) return 'The install is running.';
  if (status.freeBytes !== null && status.freeBytes < status.model.needBytes) {
    return `That drive has ${gigabytes(status.freeBytes)} free and the model needs about ${megabytes(status.model.needBytes)}. Choose another folder.`;
  }
  return null;
};

/** The Voice page's speed slider is percent change (-50..+100); the model's speed is 0.5..2. Mirrors electron/local-voice-core.js. */
export const localSpeed = (rate: number): number => {
  const value = Number(rate);
  if (!Number.isFinite(value)) return 1;
  return Math.round(Math.max(0.5, Math.min(2, 1 + value / 100)) * 100) / 100;
};

/** "af_heart" is American English, "bm_george" British, "hf_alpha" Hindi (the model's own naming). Empty for anything else. */
export const localVoiceLocale = (voice: string): string => {
  const match = /^([abh])([fm])_[a-z]+$/.exec(String(voice || ''));
  if (!match) return '';
  return match[1] === 'h' ? 'hi-IN' : match[1] === 'b' ? 'en-GB' : 'en-US';
};

export const isLocalVoiceId = (voice: string): boolean => localVoiceLocale(voice) !== '';

/** The voice to use for a language when the one chosen belongs to another: Hindi text gets a Hindi voice and the other way round. */
export const localVoiceForLanguage = (status: Pick<LocalVoiceStatus, 'voices' | 'defaultVoice' | 'defaultHindiVoice'>, language: string, current?: string): string => {
  const wanted = language === 'hi' ? 'hi' : 'en';
  const fits = status.voices.find((voice) => voice.id === current && voice.language === wanted);
  if (fits) return fits.id;
  return wanted === 'hi' ? status.defaultHindiVoice : status.defaultVoice;
};

/** What a clip cost, in plain words, so nobody waits without knowing why: seconds of sound against seconds of work. */
export const speedNote = (audioSeconds: number, workMs: number): string => {
  if (!(audioSeconds > 0) || !(workMs > 0)) return '';
  const work = workMs / 1000;
  const ratio = work / audioSeconds;
  const base = `${audioSeconds.toFixed(1)} s of sound took ${work.toFixed(1)} s to make`;
  return ratio > 1.05 ? `${base} (${ratio.toFixed(1)}× slower than real time on this computer).` : `${base} (faster than real time).`;
};

// What the page last learned about the model, so the self-test can say "not installed yet" without asking the desktop app each time.
let knownInstalled: boolean | undefined;
export const rememberLocalInstalled = (installed: boolean): void => { knownInstalled = installed; };
export const knownLocalInstalled = (): boolean | undefined => knownInstalled;

/** The desktop app's report on the offline voice, or null in a browser. */
export const fetchLocalVoiceStatus = async (): Promise<LocalVoiceStatus | null> => {
  const bridge = typeof window !== 'undefined' ? window.electron?.localVoice : undefined;
  if (!bridge) return null;
  const status = await bridge.status();
  rememberLocalInstalled(status.installed);
  return status;
};

// How long the last clip took, kept so the voice list can say what the offline voice costs on this computer.
let lastSpeed = '';
export const noteLocalSpeed = (audioSeconds: unknown, workMs: unknown): void => {
  lastSpeed = speedNote(Number(audioSeconds), Number(workMs));
};
export const lastLocalSpeed = (): string => lastSpeed;
