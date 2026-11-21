// Voice studio: text to speech with one place to pick the engine and voice.
// Engines: free Microsoft Edge neural voices (desktop app only, no key), Gemini voices, ElevenLabs and MiniMax.
import type { MediaItem } from '../types';
import { getVideoDuration } from '../utils/helpers';
import { GEMINI_VOICE_NAMES } from './narratorVoice';
import { DEFAULT_BACKUP, healthIsStale, nextHealth, type BackupSettings, type EdgeHealth } from './voiceFallback';

export type VoiceEngine = 'edge' | 'azure' | 'windows' | 'gemini' | 'elevenlabs' | 'minimax';
export const VOICE_ENGINES: VoiceEngine[] = ['edge', 'azure', 'windows', 'gemini', 'elevenlabs', 'minimax'];
export const VOICE_ENGINE_LABELS: Record<VoiceEngine, string> = {
  edge: 'Edge neural voices (free)',
  azure: 'Azure neural voices',
  windows: 'Windows voices',
  gemini: 'Gemini voices',
  elevenlabs: 'ElevenLabs',
  minimax: 'MiniMax',
};
export const VOICE_ENGINE_NOTES: Record<VoiceEngine, string> = {
  edge: 'Free Microsoft neural voices in 140+ languages. No key needed; desktop app only. Uses an unofficial Microsoft service that can change without notice.',
  azure: 'The same Microsoft neural voices through the official Azure AI Speech API. Needs your Azure Speech key and region; free tier about 500,000 characters a month, then paid.',
  windows: "Voices built into Windows: free, offline and always available, but plainer. Other languages need that language's Windows speech pack.",
  gemini: 'Uses your Gemini key. 30 expressive voices that read most languages.',
  elevenlabs: 'Uses your ElevenLabs key and credits. Your own and library voices.',
  minimax: 'Uses your Replicate key (MiniMax Speech 02 HD).',
};

export type EdgeVoice = {
  name: string;
  locale: string;
  gender: 'Female' | 'Male' | 'Neutral';
  friendlyName: string;
  styles: string[];
  categories: string[];
};

export const GEMINI_ALL_VOICES = [...new Set([
  ...GEMINI_VOICE_NAMES,
  'Achernar', 'Achird', 'Algenib', 'Algieba', 'Alnilam', 'Autonoe', 'Callirrhoe', 'Despina', 'Enceladus', 'Erinome',
  'Gacrux', 'Iapetus', 'Laomedeia', 'Pulcherrima', 'Rasalgethi', 'Sadachbia', 'Sadaltager', 'Schedar', 'Sulafat',
  'Umbriel', 'Vindemiatrix', 'Zubenelgenubi',
])];

export type VoiceSettings = {
  engine: VoiceEngine;
  /** Edge ShortName, Gemini voice name, ElevenLabs voice id or MiniMax voice id. */
  voice: string;
  /** Edge: percent change, -50..+100. MiniMax: mapped to speed. */
  rate: number;
  /** Edge: Hz change, -50..+50. */
  pitch: number;
  /** Edge: percent change, -50..+50. */
  volume: number;
};

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = { engine: 'edge', voice: 'en-US-AriaNeural', rate: 0, pitch: 0, volume: 0 };
export const DEFAULT_VOICE_FOR: Record<VoiceEngine, string> = { edge: 'en-US-AriaNeural', azure: 'en-US-AriaNeural', windows: 'Microsoft Zira Desktop', gemini: 'Kore', elevenlabs: '', minimax: '' };

/** Language name for a locale like "hi-IN", in English ("Hindi (India)"). */
export const localeLabel = (locale: string): string => {
  try {
    const display = new Intl.DisplayNames(['en'], { type: 'language' });
    return display.of(locale) || locale;
  } catch {
    return locale;
  }
};

/** "en-US-AriaNeural" → "Aria"; multilingual voices keep the word. */
export const edgeVoiceShortLabel = (name: string) =>
  name.split('-').slice(2).join(' ').replace(/Neural$/, '').replace(/Multilingual/, ' Multilingual').trim();

export type VoiceFilter = { query?: string; locale?: string; gender?: string; favoritesOnly?: boolean; favorites?: string[] };

export const filterEdgeVoices = (voices: EdgeVoice[], filter: VoiceFilter): EdgeVoice[] => {
  const query = (filter.query || '').trim().toLowerCase();
  const favorites = new Set(filter.favorites || []);
  return voices.filter((voice) => {
    if (filter.favoritesOnly && !favorites.has(voice.name)) return false;
    if (filter.locale && filter.locale !== 'all') {
      if (filter.locale.length === 2 ? !voice.locale.toLowerCase().startsWith(`${filter.locale.toLowerCase()}-`) : voice.locale !== filter.locale) return false;
    }
    if (filter.gender && filter.gender !== 'all' && voice.gender !== filter.gender) return false;
    if (!query) return true;
    return [voice.name, voice.friendlyName, voice.locale, localeLabel(voice.locale), ...voice.styles].some((part) => part.toLowerCase().includes(query));
  });
};

/** Languages present in the voice list, grouped by base language ("hi") with their count. */
export const edgeLanguages = (voices: EdgeVoice[]) => {
  const counts = new Map<string, number>();
  for (const voice of voices) {
    const base = voice.locale.split('-')[0].toLowerCase();
    counts.set(base, (counts.get(base) || 0) + 1);
  }
  return [...counts.entries()].map(([code, count]) => ({ code, label: localeLabel(code), count })).sort((a, b) => a.label.localeCompare(b.label));
};

export type ClipSplit = 'single' | 'paragraphs' | 'lines';

/** Clips to make: the whole text, one per paragraph, or one per line. */
export const splitIntoClips = (text: string, mode: ClipSplit): string[] => {
  const clean = String(text || '').replace(/\r\n?/g, '\n').trim();
  if (!clean) return [];
  if (mode === 'single') return [clean];
  if (mode === 'lines') return clean.split('\n').map((line) => line.trim()).filter(Boolean);
  return clean.split(/\n\s*\n/).map((block) => block.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
};

export const isEdgeAvailable = () => typeof window !== 'undefined' && Boolean(window.electron?.edgeTts);
export const isDesktopEngineAvailable = (engine: VoiceEngine) => typeof window !== 'undefined' && Boolean(
  engine === 'edge' ? window.electron?.edgeTts : engine === 'azure' ? window.electron?.azureTts : engine === 'windows' ? window.electron?.windowsTts : true);

const AZURE_KEY = 'azure_speech_key';
const AZURE_REGION = 'azure_speech_region';
export type AzureCredentials = { key: string; region: string };
export const loadAzureCredentials = (): AzureCredentials => {
  try { return { key: window.localStorage.getItem(AZURE_KEY) || '', region: window.localStorage.getItem(AZURE_REGION) || '' }; }
  catch { return { key: '', region: '' }; }
};
export const saveAzureCredentials = (credentials: AzureCredentials) => {
  try {
    window.localStorage.setItem(AZURE_KEY, credentials.key.trim());
    window.localStorage.setItem(AZURE_REGION, credentials.region.trim().toLowerCase().replace(/\s+/g, ''));
  } catch { /* storage blocked */ }
};
export const hasAzureCredentials = (credentials = loadAzureCredentials()) => Boolean(credentials.key.trim() && credentials.region.trim());

const FAVORITES_KEY = 'voice_studio_favorites_v1';
const BACKUP_KEY = 'voice_studio_backup_v1';
const HEALTH_KEY = 'voice_studio_edge_health_v1';
const SETTINGS_KEY = 'voice_studio_settings_v1';

const readStorage = <T,>(key: string, fallback: T): T => {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch { return fallback; }
};
const writeStorage = (key: string, value: unknown) => {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
};

export const loadFavoriteVoices = (): string[] => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(FAVORITES_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((value) => typeof value === 'string') : [];
  } catch { return []; }
};
export const saveFavoriteVoices = (names: string[]) => writeStorage(FAVORITES_KEY, [...new Set(names)]);
export const loadVoiceSettings = (): VoiceSettings => {
  const settings = readStorage<VoiceSettings>(SETTINGS_KEY, DEFAULT_VOICE_SETTINGS);
  return VOICE_ENGINES.includes(settings.engine) ? settings : DEFAULT_VOICE_SETTINGS;
};
export const saveVoiceSettings = (settings: VoiceSettings) => writeStorage(SETTINGS_KEY, settings);
export const loadBackupSettings = (): BackupSettings => {
  const stored = readStorage<BackupSettings>(BACKUP_KEY, DEFAULT_BACKUP);
  return { ...DEFAULT_BACKUP, ...stored, voices: { ...(stored.voices || {}) } };
};
export const saveBackupSettings = (settings: BackupSettings) => writeStorage(BACKUP_KEY, settings);

const SPEAKER_VOICES_KEY = 'voice_studio_speaker_voices_v1';
/** Edge and Azure share voice names, so they share speaker choices; every other engine has its own. */
export const speakerVoiceGroup = (engine: VoiceEngine) => (usesNeuralVoiceList(engine) ? 'neural' : engine);
/** Voice chosen per speaker name, per engine group ({ neural: { Ravi: "hi-IN-MadhurNeural" } }). */
export const loadSpeakerVoices = (): Record<string, Record<string, string>> => readStorage<Record<string, Record<string, string>>>(SPEAKER_VOICES_KEY, {});
export const saveSpeakerVoices = (choices: Record<string, Record<string, string>>) => writeStorage(SPEAKER_VOICES_KEY, choices);

export const loadEdgeHealth =(): EdgeHealth | null => {
  try { const raw = window.localStorage.getItem(HEALTH_KEY); return raw ? JSON.parse(raw) as EdgeHealth : null; } catch { return null; }
};
export const recordEdgeHealth = (ok: boolean, error?: string): EdgeHealth => {
  const health = nextHealth(loadEdgeHealth(), ok, error);
  writeStorage(HEALTH_KEY, health);
  return health;
};

/** Speaks one short word with Edge, at most once a day (every 30 minutes while it is failing). */
export const checkEdgeHealth = async (force = false): Promise<EdgeHealth | null> => {
  const bridge = typeof window !== 'undefined' ? window.electron?.edgeTts : undefined;
  if (!bridge) return null;
  const current = loadEdgeHealth();
  if (!force && !healthIsStale(current)) return current;
  const result = await bridge.synthesize({ text: 'OK.', voice: 'en-US-AriaNeural' })
    .catch((error: unknown) => ({ ok: false, error: error instanceof Error ? error.message : String(error) }));
  return recordEdgeHealth(Boolean(result.ok), result.ok ? undefined : result.error);
};

let edgeVoicesPromise: Promise<EdgeVoice[]> | null = null;
export const fetchEdgeVoices = (refresh = false): Promise<EdgeVoice[]> => {
  const bridge = typeof window !== 'undefined' ? window.electron?.edgeTts : undefined;
  if (!bridge) return Promise.reject(new Error('The free Edge voices need the desktop app.'));
  if (!edgeVoicesPromise || refresh) {
    edgeVoicesPromise = bridge.listVoices({ refresh }).then((result) => {
      if (!result.ok || !result.voices) throw new Error(result.error || 'Could not load the Edge voice list.');
      return result.voices;
    });
    edgeVoicesPromise.catch(() => { edgeVoicesPromise = null; });
  }
  return edgeVoicesPromise;
};

const bytesToUrl = (bytes: Uint8Array, mimeType: string): string => {
  // Data URLs stay readable from every part of the app until the project saves the file to disk.
  if (bytes.byteLength <= 8 * 1024 * 1024) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return `data:${mimeType};base64,${btoa(binary)}`;
  }
  return URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mimeType }));
};

const slug = (text: string) => text.replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '').slice(0, 24) || 'voice';

const BRIDGE_LABEL: Record<'edge' | 'azure' | 'windows', string> = { edge: 'Edge voice', azure: 'Azure voice', windows: 'Windows voice' };

type BridgeResult = {
  ok: boolean; bytes?: Uint8Array; mimeType?: string; error?: string;
  timings?: { words: Array<{ text: string; start: number; end: number }>; sentences?: Array<{ text: string; start: number; end: number }> };
};

/** The word times a desktop voice sent with its audio, or nothing when it sent none (Azure, Windows). */
const wordTimingsFrom = (result: BridgeResult): Pick<MediaItem, 'wordTimings' | 'wordTimingSource'> => {
  const words = (result.timings?.words || []).filter((word) => word && typeof word.text === 'string' && Number.isFinite(word.start) && Number.isFinite(word.end));
  return words.length ? { wordTimings: words.map(({ text, start, end }) => ({ text, start, end })), wordTimingSource: 'edge' } : {};
};

/** Edge, Azure and Windows voices run in the desktop app's main process. */
const synthesizeDesktop = async (engine: 'edge' | 'azure' | 'windows', text: string, settings: VoiceSettings): Promise<MediaItem> => {
  const desktop = typeof window !== 'undefined' ? window.electron : undefined;
  const payload = { text, voice: settings.voice, rate: settings.rate, pitch: settings.pitch, volume: settings.volume };
  let result: BridgeResult;
  if (engine === 'edge' && desktop?.edgeTts) result = await desktop.edgeTts.synthesize(payload);
  else if (engine === 'azure' && desktop?.azureTts) result = await desktop.azureTts.synthesize({ ...payload, ...loadAzureCredentials() });
  else if (engine === 'windows' && desktop?.windowsTts) result = await desktop.windowsTts.synthesize(payload);
  else throw new Error(`${VOICE_ENGINE_LABELS[engine]} need the desktop app.`);
  if (!result.ok || !result.bytes) throw new Error(result.error || `${BRIDGE_LABEL[engine]} generation failed.`);
  const bytes = result.bytes instanceof Uint8Array ? result.bytes : new Uint8Array(result.bytes as ArrayLike<number>);
  const mimeType = result.mimeType || 'audio/mpeg';
  const url = bytesToUrl(bytes, mimeType);
  let duration: number | undefined;
  try { duration = await getVideoDuration(url); } catch { duration = undefined; }
  const shortName = engine === 'windows' ? settings.voice.replace(/^Microsoft\s+/, '').replace(/\s+Desktop$/, '') : edgeVoiceShortLabel(settings.voice);
  return {
    id: `${engine}-tts-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: `${shortName || 'voice'}_${slug(text)}.${mimeType === 'audio/wav' ? 'wav' : 'mp3'}`,
    type: 'audio',
    url,
    source: 'generated',
    generatedBy: `${BRIDGE_LABEL[engine]} ${settings.voice}`,
    prompt: text,
    duration,
    ...wordTimingsFrom(result),
  };
};

/** Speaks `text` with the chosen engine and voice and returns an audio media item. */
export const synthesizeVoice = async (text: string, settings: VoiceSettings): Promise<MediaItem> => {
  const clean = String(text || '').trim();
  if (!clean) throw new Error('There is no text to speak.');
  if (settings.engine === 'edge' || settings.engine === 'azure' || settings.engine === 'windows') return synthesizeDesktop(settings.engine, clean, settings);
  const voice = settings.voice?.trim() || undefined;
  let item: MediaItem;
  if (settings.engine === 'gemini') item = await (await import('./geminiService')).generateSpeechWithTTS(clean, undefined, voice || 'Kore');
  else if (settings.engine === 'minimax') item = await (await import('./replicateService')).generateSpeechWithMinimax(clean, { voice, speed: Math.max(0.5, Math.min(2, 1 + settings.rate / 100)) });
  else item = await (await import('./elevenLabsService')).generateSpeechWithElevenLabs(clean, { voiceId: voice });
  return { ...item, name: `${settings.engine}_${slug(clean)}.${item.name?.split('.').pop() || 'mp3'}`, prompt: clean, generatedBy: `${VOICE_ENGINE_LABELS[settings.engine]} ${voice || 'default'}` };
};

/** Paid engines spend credits; Edge and Windows voices are free. */
export const engineIsPaid = (engine: VoiceEngine) => engine !== 'edge' && engine !== 'windows';

/** Engines whose voices are Microsoft neural voice names (the Edge voice list applies to both). */
export const usesNeuralVoiceList = (engine: VoiceEngine) => engine === 'edge' || engine === 'azure';

export type WindowsVoice = { name: string; locale: string; gender: 'Female' | 'Male' | 'Neutral' };
let windowsVoicesPromise: Promise<WindowsVoice[]> | null = null;
export const fetchWindowsVoices = (refresh = false): Promise<WindowsVoice[]> => {
  const bridge = typeof window !== 'undefined' ? window.electron?.windowsTts : undefined;
  if (!bridge) return Promise.reject(new Error('Windows voices need the desktop app on Windows.'));
  if (!windowsVoicesPromise || refresh) {
    windowsVoicesPromise = bridge.listVoices().then((result) => {
      if (!result.ok || !result.voices) throw new Error(result.error || 'Could not list Windows voices.');
      return result.voices;
    });
    windowsVoicesPromise.catch(() => { windowsVoicesPromise = null; });
  }
  return windowsVoicesPromise;
};

/** Checks an Azure key and region by loading its voice list. */
export const testAzureCredentials = async (credentials: AzureCredentials): Promise<{ ok: boolean; count?: number; error?: string }> => {
  const bridge = typeof window !== 'undefined' ? window.electron?.azureTts : undefined;
  if (!bridge) return { ok: false, error: 'Azure voices need the desktop app.' };
  const result = await bridge.listVoices(credentials);
  return result.ok ? { ok: true, count: result.voices?.length || 0 } : { ok: false, error: result.error || 'Azure check failed.' };
};

/** A Narrator voice for the Project (shots), when the engine is one the Narrator supports. */
export const toNarratorVoice = (settings: VoiceSettings) =>
  settings.engine === 'gemini' || settings.engine === 'elevenlabs' || settings.engine === 'minimax' ? { provider: settings.engine, voice: settings.voice } : null;
