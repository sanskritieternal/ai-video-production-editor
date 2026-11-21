// Narration for other pages (ScriptFlow's Assemble): makes voice clips with the voice chosen on the Voice
// page and follows the same backup rule when the free Edge voices are down.
import type { MediaItem } from '../types';
import { confirmAction } from './appDialogs';
import { BACKUP_ENGINE_LABELS, resolveBackupSettings, runVoiceBatch, type BatchOutcome } from './voiceFallback';
import {
  VOICE_ENGINE_LABELS, edgeVoiceShortLabel, fetchWindowsVoices, hasAzureCredentials, isDesktopEngineAvailable, loadAzureCredentials,
  loadBackupSettings, loadVoiceSettings, recordEdgeHealth, type VoiceEngine, type VoiceSettings,
} from './voiceStudio';
import { loadPronunciations } from './voicePronunciation';
import { speakScripted } from './voiceScripted';

/** "Edge neural voices (free) · Swara" for the current Voice page choice. */
export const describeCurrentVoice = () => {
  const settings = loadVoiceSettings();
  const name = settings.engine === 'edge' || settings.engine === 'azure' ? edgeVoiceShortLabel(settings.voice) : settings.voice || 'default voice';
  return { settings, label: `${VOICE_ENGINE_LABELS[settings.engine]} · ${name}` };
};

/** Why the Voice page's engine cannot run here, or null. */
export const currentVoiceProblem = (settings: VoiceSettings = loadVoiceSettings()): string | null => {
  if (!isDesktopEngineAvailable(settings.engine)) return `${VOICE_ENGINE_LABELS[settings.engine]} need the desktop app.`;
  if (settings.engine === 'azure' && !hasAzureCredentials(loadAzureCredentials())) return 'Add your Azure Speech key on the Voice page first.';
  return null;
};

/** Makes one voice clip per text, in order, with the Voice page's voice and backup rule. */
export const makeNarration = async (
  texts: string[],
  onProgress?: (done: number, total: number, phase: 'primary' | 'backup') => void,
  isCancelled?: () => boolean,
): Promise<BatchOutcome<MediaItem> & { backupProblem?: string }> => {
  const settings = loadVoiceSettings();
  const backup = loadBackupSettings();
  const engine = backup.engine as VoiceEngine;
  let target: VoiceSettings | { unavailable: string };
  if (!isDesktopEngineAvailable(engine)) target = { unavailable: `${BACKUP_ENGINE_LABELS[backup.engine]} need the desktop app` };
  else if (engine === 'azure' && !hasAzureCredentials(loadAzureCredentials())) target = { unavailable: 'no Azure Speech key and region are set' };
  else {
    const installed = engine === 'windows' ? await fetchWindowsVoices().catch(() => []) : [];
    const resolved = resolveBackupSettings(settings, backup, installed) as VoiceSettings;
    target = engine === 'windows' && !resolved.voice ? { unavailable: 'no Windows voice is installed' } : resolved;
  }
  const outcome = await runVoiceBatch<MediaItem>({
    texts,
    primary: settings,
    backup,
    backupSettings: target,
    // Pauses and [[shown|spoken]] in the scene text work here too, and so does the Voice page's pronunciation list.
    synth: (text, chosen) => speakScripted(text, chosen as VoiceSettings, { pronunciations: loadPronunciations() }),
    ask: (message, confirmLabel) => confirmAction(message, { title: 'The free Edge voices are down', confirmLabel }),
    concurrency: settings.engine === 'edge' || settings.engine === 'windows' ? 3 : 2,
    isCancelled,
    onProgress,
  });
  if (settings.engine === 'edge') {
    if (outcome.outage) recordEdgeHealth(false, outcome.outage);
    else if (outcome.results.some((result) => result.ok && result.engine === 'edge')) recordEdgeHealth(true);
  }
  return { ...outcome, backupProblem: 'unavailable' in target ? target.unavailable : undefined };
};
