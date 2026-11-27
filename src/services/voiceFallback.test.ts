import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKUP_ENGINES, DEFAULT_BACKUP, backupIsPaid, backupKeepsVoice, fallbackQuestion, healthIsStale, isEdgeOutage, localBackupProblem, localBackupVoice, nextHealth, resolveBackupSettings, runVoiceBatch, voiceLanguage,
  type BackupSettings, type PrimarySettings,
} from './voiceFallback.ts';

const primary: PrimarySettings = { engine: 'edge', voice: 'hi-IN-SwaraNeural', rate: 10, pitch: 0, volume: 0 };
const OUTAGE = 'The Edge voice service refused the request (HTTP 403). Microsoft may have changed its check.';

test('outage detection ignores request mistakes', () => {
  assert.ok(isEdgeOutage(OUTAGE));
  assert.ok(isEdgeOutage('Edge voice connection failed: ECONNRESET'));
  assert.ok(!isEdgeOutage('"Kore" is not an Edge voice name (for example en-US-AriaNeural).'));
  assert.ok(!isEdgeOutage('Azure Speech refused the key (HTTP 401).'));
});

test('backup voice: Azure keeps the voice, others use the language map', () => {
  assert.equal(voiceLanguage('hi-IN-SwaraNeural'), 'hi');
  assert.deepEqual(resolveBackupSettings(primary, { ...DEFAULT_BACKUP, engine: 'azure' }), { ...primary, engine: 'azure' });
  const gemini: BackupSettings = { policy: 'auto', engine: 'gemini', voices: { hi: 'Leda', '*': 'Puck' } };
  assert.equal(resolveBackupSettings(primary, gemini).voice, 'Leda');
  assert.equal(resolveBackupSettings({ ...primary, voice: 'en-US-AriaNeural' }, gemini).voice, 'Puck');
  assert.equal(resolveBackupSettings(primary, { ...gemini, voices: {} }).voice, 'Kore');
  const windows = resolveBackupSettings(primary, { policy: 'auto', engine: 'windows', voices: {} }, [{ name: 'Microsoft Zira Desktop', locale: 'en-US' }, { name: 'Microsoft Kalpana', locale: 'hi-IN' }]);
  assert.equal(windows.voice, 'Microsoft Kalpana');
});

const fakeSynth = (failEdge: boolean, calls: string[]) => async (text: string, settings: PrimarySettings) => {
  calls.push(`${settings.engine}:${text}`);
  if (settings.engine === 'edge' && failEdge) throw new Error(OUTAGE);
  return `${settings.engine}/${settings.voice}/${text}`;
};

test('no outage: nothing else happens', async () => {
  const calls: string[] = [];
  const out = await runVoiceBatch({
    texts: ['a', 'b'], primary, backup: DEFAULT_BACKUP, backupSettings: { ...primary, engine: 'azure' },
    synth: fakeSynth(false, calls), ask: async () => { throw new Error('should not ask'); },
  });
  assert.equal(out.fallback, 'none');
  assert.deepEqual(out.results.map((r) => r.ok && r.item), ['edge/hi-IN-SwaraNeural/a', 'edge/hi-IN-SwaraNeural/b']);
});

test('an outage stops further Edge calls and Azure redoes only the failed clips after asking', async () => {
  const calls: string[] = [];
  let asked = '';
  let first = true;
  const synth = async (text: string, settings: PrimarySettings) => {
    calls.push(`${settings.engine}:${text}`);
    if (settings.engine === 'edge') {
      if (first) { first = false; return `edge/${text}`; }
      throw new Error(OUTAGE);
    }
    return `${settings.engine}/${text}`;
  };
  const out = await runVoiceBatch({
    texts: ['a', 'b', 'c', 'd'], primary, backup: { ...DEFAULT_BACKUP, policy: 'ask', engine: 'azure' },
    backupSettings: { ...primary, engine: 'azure' }, synth, concurrency: 1,
    ask: async (message) => { asked = message; return true; },
  });
  assert.equal(out.fallback, 'retried-failed');
  assert.match(asked, /3 missing clips with Azure/);
  assert.deepEqual(calls.filter((call) => call.startsWith('edge')), ['edge:a', 'edge:b']);
  assert.deepEqual(out.results.map((r) => r.ok && r.item), ['edge/a', 'azure/b', 'azure/c', 'azure/d']);
});

test('a different-voice backup redoes the whole batch so the voice never changes halfway', async () => {
  let edgeCalls = 0;
  const synth = async (text: string, settings: PrimarySettings) => {
    if (settings.engine === 'edge') { edgeCalls += 1; if (edgeCalls > 1) throw new Error(OUTAGE); }
    return `${settings.engine}/${text}`;
  };
  const backup: BackupSettings = { policy: 'auto', engine: 'gemini', voices: {} };
  const out = await runVoiceBatch({
    texts: ['a', 'b', 'c'], primary, backup, backupSettings: resolveBackupSettings(primary, backup), synth, concurrency: 1,
    ask: async () => { throw new Error('auto should not ask'); },
  });
  assert.equal(out.fallback, 'redone-all');
  assert.deepEqual(out.results.map((r) => r.ok && r.item), ['gemini/a', 'gemini/b', 'gemini/c']);
  assert.ok(out.results.every((r) => r.engine === 'gemini'));
});

test('several speakers: each clip uses its own voice, also in the backup', async () => {
  const voices = ['hi-IN-SwaraNeural', 'hi-IN-MadhurNeural', 'hi-IN-SwaraNeural'];
  const backupVoices = ['Kore', 'Puck', 'Kore'];
  let edgeCalls = 0;
  const synth = async (text: string, settings: PrimarySettings) => {
    if (settings.engine === 'edge') { edgeCalls += 1; if (edgeCalls > 1) throw new Error(OUTAGE); }
    return `${settings.engine}/${settings.voice}/${text}`;
  };
  const ok = await runVoiceBatch({
    texts: ['a', 'b', 'c'], primary, backup: DEFAULT_BACKUP, backupSettings: { ...primary, engine: 'azure' },
    synth: async (text, settings) => `${settings.voice}/${text}`, primaryFor: (index) => ({ ...primary, voice: voices[index] }),
    ask: async () => true,
  });
  assert.deepEqual(ok.results.map((r) => r.ok && r.item), ['hi-IN-SwaraNeural/a', 'hi-IN-MadhurNeural/b', 'hi-IN-SwaraNeural/c']);
  const backup: BackupSettings = { policy: 'auto', engine: 'gemini', voices: {} };
  const out = await runVoiceBatch({
    texts: ['a', 'b', 'c'], primary, backup, backupSettings: resolveBackupSettings(primary, backup), synth, concurrency: 1,
    primaryFor: (index) => ({ ...primary, voice: voices[index] }),
    backupFor: (index, resolved) => ({ ...resolved, voice: backupVoices[index] }),
    ask: async () => true,
  });
  assert.equal(out.fallback, 'redone-all');
  assert.deepEqual(out.results.map((r) => r.ok && r.item), ['gemini/Kore/a', 'gemini/Puck/b', 'gemini/Kore/c']);
});

test('stop, decline and missing backup leave the failures as they are', async () => {
  const base = { texts: ['a'], primary, synth: fakeSynth(true, []), backupSettings: { ...primary, engine: 'azure' } as PrimarySettings };
  assert.equal((await runVoiceBatch({ ...base, backup: { ...DEFAULT_BACKUP, policy: 'stop' }, ask: async () => true })).fallback, 'stopped');
  assert.equal((await runVoiceBatch({ ...base, backup: DEFAULT_BACKUP, ask: async () => false })).fallback, 'declined');
  const none = await runVoiceBatch({ ...base, backup: DEFAULT_BACKUP, backupSettings: { unavailable: 'Add your Azure key.' }, ask: async () => true });
  assert.equal(none.fallback, 'no-backup');
  assert.equal(none.results[0].ok, false);
});

test('question text names the trade-off', () => {
  const mixed = fallbackQuestion({ failed: 3, total: 10, keepsVoice: false, backupLabel: 'Gemini voices', outage: 'HTTP 403', paid: true });
  assert.match(mixed.message, /Redo all 10 clips/);
  assert.match(mixed.message, /credits/);
  assert.equal(mixed.confirmLabel, 'Use backup for all 10');
});

test('health record keeps when the outage started and rechecks sooner while failing', () => {
  const now = 1_000_000_000;
  const down = nextHealth(null, false, 'x', now);
  assert.equal(down.failingSince, now);
  const stillDown = nextHealth(down, false, 'x', now + 5000);
  assert.equal(stillDown.failingSince, now);
  assert.equal(nextHealth(stillDown, true, undefined, now + 9000).failingSince, undefined);
  assert.ok(healthIsStale(null));
  assert.ok(!healthIsStale({ ok: true, checkedAt: now }, now + 60_000));
  assert.ok(healthIsStale({ ok: false, checkedAt: now }, now + 31 * 60_000));
});

test('a local voice id names its language like an Edge voice name does', () => {
  assert.equal(voiceLanguage('af_heart'), 'en');
  assert.equal(voiceLanguage('bm_george'), 'en');
  assert.equal(voiceLanguage('hf_alpha'), 'hi');
  assert.equal(voiceLanguage('hm_psi'), 'hi');
  assert.equal(voiceLanguage('hi-IN-SwaraNeural'), 'hi');
  assert.equal(voiceLanguage('Kore'), '');
  assert.equal(voiceLanguage('Microsoft Zira Desktop'), '');
});

test('the offline voices are a free backup that speaks the language of the batch, English or Hindi', () => {
  assert.ok(BACKUP_ENGINES.includes('local'));
  assert.equal(backupIsPaid('local'), false);
  assert.equal(backupKeepsVoice('local'), false, 'a different voice: the whole batch is made again');
  const settings = (voice: string) => ({ engine: 'edge', voice, rate: 10, pitch: 0, volume: 0 });
  const local = { ...DEFAULT_BACKUP, engine: 'local' as const };
  assert.deepEqual(resolveBackupSettings(settings('hi-IN-SwaraNeural'), local), { engine: 'local', voice: 'hf_alpha', rate: 10, pitch: 0, volume: 0 });
  assert.equal(resolveBackupSettings(settings('en-GB-RyanNeural'), local).voice, 'af_heart');
  assert.equal(resolveBackupSettings(settings('Microsoft Zira Desktop'), local).voice, 'af_heart', 'a voice of no known language is taken as English');
  assert.equal(resolveBackupSettings(settings('gu-IN-DhwaniNeural'), local).voice, '', 'Gujarati has no offline voice');
  assert.match(localBackupProblem('gu-IN-DhwaniNeural'), /English and Hindi only.*speaks Gujarati/);
  assert.match(localBackupProblem('Kore'), /another language/);
  // the voice chosen for a language is used when it speaks that language
  const chosen = { ...local, voices: { hi: 'hm_omega', en: 'hm_omega', '*': 'bm_george' } };
  assert.equal(resolveBackupSettings(settings('hi-IN-MadhurNeural'), chosen).voice, 'hm_omega');
  assert.equal(resolveBackupSettings(settings('en-US-AriaNeural'), chosen).voice, 'af_heart', 'a Hindi voice chosen for English is not used for English');
  assert.equal(localBackupVoice('en', 'bm_george'), 'bm_george');
  assert.equal(localBackupVoice('hi', 'af_heart'), 'hf_alpha');
  assert.equal(localBackupVoice('en', 'not-a-voice'), 'af_heart');
  assert.equal(localBackupVoice('fr'), '');
});
