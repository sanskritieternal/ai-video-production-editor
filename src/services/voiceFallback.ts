// What the Voice page does when the free Edge voices stop working: notice the outage, then either ask,
// switch to the chosen backup engine, or stop. A backup that has the same voices (Azure) only redoes the
// clips that failed. A backup with a different voice redoes the whole batch, so one narration never
// mixes two voices. Pure logic; the engines are passed in.

export type BackupEngine = 'azure' | 'windows' | 'local' | 'gemini' | 'elevenlabs' | 'minimax';
export const BACKUP_ENGINES: BackupEngine[] = ['azure', 'windows', 'local', 'gemini', 'elevenlabs', 'minimax'];
export const BACKUP_ENGINE_LABELS: Record<BackupEngine, string> = {
  azure: 'Azure neural voices (same voices)',
  windows: 'Windows built-in voices (free, offline)',
  local: 'Local voices (free, offline; English and Hindi; slow)',
  gemini: 'Gemini voices',
  elevenlabs: 'ElevenLabs',
  minimax: 'MiniMax',
};

export type FailurePolicy = 'ask' | 'auto' | 'stop';
export const FAILURE_POLICY_LABELS: Record<FailurePolicy, string> = {
  ask: 'Ask me',
  auto: 'Use my backup automatically',
  stop: 'Stop',
};

export type BackupSettings = {
  policy: FailurePolicy;
  engine: BackupEngine;
  /** Voice per language code ("hi", "en"), or "*" for any language. Not used by Azure, which keeps the same voice. */
  voices: Record<string, string>;
};

export const DEFAULT_BACKUP: BackupSettings = { policy: 'ask', engine: 'azure', voices: {} };
export const BACKUP_DEFAULT_VOICE: Record<BackupEngine, string> = { azure: '', windows: '', local: '', gemini: 'Kore', elevenlabs: '', minimax: '' };

export const backupKeepsVoice = (engine: BackupEngine) => engine === 'azure';
export const backupIsPaid = (engine: BackupEngine) => engine !== 'windows' && engine !== 'local';

export type PrimarySettings = { engine: string; voice: string; rate: number; pitch: number; volume: number };

/** Language code of an Edge/Azure voice name: "hi-IN-SwaraNeural" → "hi". */
export const voiceLanguage = (voice: string) => {
  const text = String(voice || '');
  // A local (Kokoro) voice is named by the model, not by a locale: "af_heart" and "bm_george" speak English, "hf_alpha" Hindi.
  const local = /^([abh])[fm]_[a-z]+$/.exec(text);
  if (local) return local[1] === 'h' ? 'hi' : 'en';
  return (text.match(/^([a-z]{2,3})-/i)?.[1] || '').toLowerCase();
};

/**
 * The local (offline) voice a backup uses for a language: the one chosen, when it speaks that language, else the default for English or Hindi.
 * Empty when the offline voices do not speak the language. A voice whose language is not known (a Windows voice name, say) is taken as English.
 */
export const localBackupVoice = (language: string, chosen = ''): string => {
  const wanted = language === 'hi' ? 'hi' : language === 'en' || language === '' ? 'en' : '';
  if (!wanted) return '';
  if (chosen && voiceLanguage(chosen) === wanted && /^[abh][fm]_[a-z]+$/.test(chosen)) return chosen;
  return wanted === 'hi' ? 'hf_alpha' : 'af_heart';
};

/** The sentence for why the local backup cannot speak a batch whose voice is in another language. */
export const localBackupProblem = (primaryVoice: string): string => {
  const code = voiceLanguage(primaryVoice);
  // "gu" is written "Gujarati" where the platform knows the name.
  let name = code;
  try { name = (code && new Intl.DisplayNames(['en'], { type: 'language' }).of(code)) || code; } catch { name = code; }
  return `the offline voices speak English and Hindi only, and this voice speaks ${name || 'another language'}`;
};

/** The settings a clip is redone with. Azure keeps the same voice; the others use the voice set for the language. */
export const resolveBackupSettings = (primary: PrimarySettings, backup: BackupSettings, installedWindowsVoices: Array<{ name: string; locale: string }> = []): PrimarySettings => {
  if (backup.engine === 'azure') return { ...primary, engine: 'azure' };
  const lang = voiceLanguage(primary.voice);
  if (backup.engine === 'local') return { ...primary, engine: 'local', voice: localBackupVoice(lang, backup.voices[lang] || backup.voices['*'] || '') };
  let voice = backup.voices[lang] || backup.voices['*'] || BACKUP_DEFAULT_VOICE[backup.engine];
  if (backup.engine === 'windows' && !voice) {
    voice = (installedWindowsVoices.find((entry) => entry.locale.toLowerCase().startsWith(`${lang}-`)) || installedWindowsVoices[0])?.name || '';
  }
  return { ...primary, engine: backup.engine, voice };
};

/**
 * True when an error means the Edge service itself is down or refusing (so retrying more clips with it is
 * pointless). Mistakes in the request (empty text, a bad voice name, text too long) are not an outage.
 */
export const isEdgeOutage = (message: string) =>
  /Edge voice (service|connection)/i.test(message) && !/no text|not an Edge voice|too long/i.test(message);

export type ClipResult<T> = { ok: true; item: T; engine: string } | { ok: false; error: string; engine: string };

export type BatchOutcome<T> = {
  results: Array<ClipResult<T>>;
  /** What happened after an Edge outage. */
  fallback: 'none' | 'retried-failed' | 'redone-all' | 'declined' | 'stopped' | 'no-backup';
  outage?: string;
  backupEngine?: string;
};

export type RunBatchOptions<T> = {
  texts: string[];
  primary: PrimarySettings;
  backup: BackupSettings;
  /** Resolved backup settings, or a reason the backup cannot run (for example "Add your Azure key"). */
  backupSettings: PrimarySettings | { unavailable: string };
  synth: (text: string, settings: PrimarySettings) => Promise<T>;
  /** Several speakers: the settings for clip `index` (same engine as `primary`). Default: `primary` for every clip. */
  primaryFor?: (index: number) => PrimarySettings;
  /** Several speakers: the backup settings for clip `index`, given the resolved backup. Default: that backup for every clip. */
  backupFor?: (index: number, backup: PrimarySettings) => PrimarySettings;
  /** Asks the user; resolves true to go ahead. Used with the "ask" policy. */
  ask: (message: string, confirmLabel: string) => Promise<boolean>;
  concurrency?: number;
  isCancelled?: () => boolean;
  onProgress?: (done: number, total: number, phase: 'primary' | 'backup') => void;
};

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

const runLimited = async <I, R>(items: I[], limit: number, task: (item: I) => Promise<R>, isCancelled?: () => boolean) => {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      if (isCancelled?.()) return;
      const item = items[next++];
      await task(item);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
};

/** The question shown with the "ask" policy, and its button label. */
export const fallbackQuestion = (args: { failed: number; total: number; keepsVoice: boolean; backupLabel: string; outage: string; paid: boolean }) => {
  const what = args.keepsVoice
    ? `Make the ${args.failed} missing clip${args.failed === 1 ? '' : 's'} with ${args.backupLabel}? It uses the same voice, so they will match.`
    : args.failed === args.total
      ? `Make all ${args.total} clip${args.total === 1 ? '' : 's'} with ${args.backupLabel} instead? The voice will be different from the Edge voice.`
      : `Redo all ${args.total} clips with ${args.backupLabel}, so the whole narration has one voice? (${args.total - args.failed} were already made with Edge; mixing them would change the voice halfway.)`;
  return {
    message: `The free Edge voices are not working right now (${args.outage}). ${args.failed} of ${args.total} clip${args.total === 1 ? '' : 's'} could not be made.\n\n${what}${args.paid ? ' This uses provider credits.' : ''}`,
    confirmLabel: args.keepsVoice ? `Make ${args.failed} with backup` : `Use backup for all ${args.total}`,
  };
};

/** Makes every clip with the main engine, then applies the failure policy if the Edge service is down. */
export const runVoiceBatch = async <T,>(options: RunBatchOptions<T>): Promise<BatchOutcome<T>> => {
  const { texts, primary, backup, synth } = options;
  const limit = options.concurrency ?? 3;
  const results: Array<ClipResult<T>> = texts.map(() => ({ ok: false, error: 'Not made.', engine: primary.engine }));
  let outage: string | undefined;
  let done = 0;

  await runLimited(texts.map((text, index) => ({ text, index })), limit, async ({ text, index }) => {
    if (outage) { results[index] = { ok: false, error: outage, engine: primary.engine }; return; }
    try {
      results[index] = { ok: true, item: await synth(text, options.primaryFor?.(index) ?? primary), engine: primary.engine };
    } catch (error) {
      const message = errorText(error);
      results[index] = { ok: false, error: message, engine: primary.engine };
      if (primary.engine === 'edge' && isEdgeOutage(message)) outage = message;
    }
    done += 1;
    options.onProgress?.(done, texts.length, 'primary');
  }, options.isCancelled);

  if (!outage) return { results, fallback: 'none' };
  if (backup.policy === 'stop' || options.isCancelled?.()) return { results, fallback: 'stopped', outage };
  if ('unavailable' in options.backupSettings) return { results, fallback: 'no-backup', outage };

  const backupSettings = options.backupSettings;
  const failed = results.map((result, index) => (result.ok ? -1 : index)).filter((index) => index >= 0);
  const keepsVoice = backupKeepsVoice(backup.engine);
  const targets = keepsVoice ? failed : texts.map((_, index) => index);
  if (backup.policy === 'ask') {
    const question = fallbackQuestion({ failed: failed.length, total: texts.length, keepsVoice, backupLabel: BACKUP_ENGINE_LABELS[backup.engine], outage, paid: backupIsPaid(backup.engine) });
    if (!(await options.ask(question.message, question.confirmLabel))) return { results, fallback: 'declined', outage };
  }

  let redone = 0;
  await runLimited(targets, Math.min(limit, 2), async (index) => {
    const chosen = options.backupFor?.(index, backupSettings) ?? backupSettings;
    try {
      results[index] = { ok: true, item: await synth(texts[index], chosen), engine: chosen.engine };
    } catch (error) {
      results[index] = { ok: false, error: errorText(error), engine: chosen.engine };
    }
    redone += 1;
    options.onProgress?.(redone, targets.length, 'backup');
  }, options.isCancelled);
  return { results, fallback: keepsVoice ? 'retried-failed' : 'redone-all', outage, backupEngine: backupSettings.engine };
};

export type EdgeHealth = { ok: boolean; checkedAt: number; error?: string; failingSince?: number };

/** Whether the daily Edge check should run again. */
export const healthIsStale = (health: EdgeHealth | null, now = Date.now(), maxAgeMs = 24 * 60 * 60 * 1000) =>
  !health || now - health.checkedAt > maxAgeMs || !health.ok && now - health.checkedAt > 30 * 60 * 1000;

/** The next health record after a check or a batch; keeps when the outage started. */
export const nextHealth = (previous: EdgeHealth | null, ok: boolean, error?: string, now = Date.now()): EdgeHealth =>
  ok ? { ok: true, checkedAt: now } : { ok: false, checkedAt: now, error, failingSince: previous && !previous.ok && previous.failingSince ? previous.failingSince : now };
