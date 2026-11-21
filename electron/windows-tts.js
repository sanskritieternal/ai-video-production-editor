// Windows built-in voices (System.Speech, SAPI 5): free, offline, always available on Windows, plainer
// than the neural voices. The last-resort backup when the online engines fail. Runs PowerShell with the
// text in a temporary JSON file, never on the command line, and returns a WAV file's bytes.
const { execFile } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const MAX_TEXT_CHARS = 20000;

const psQuote = (value) => `'${String(value).replace(/'/g, "''")}'`;

/** PowerShell for one action; it reads everything else from the JSON file at `argsPath`. */
const buildScript = (argsPath) => [
  '$ErrorActionPreference = "Stop"',
  'Add-Type -AssemblyName System.Speech',
  `$a = Get-Content -Raw -Encoding UTF8 -LiteralPath ${psQuote(argsPath)} | ConvertFrom-Json`,
  '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer',
  'try {',
  '  if ($a.action -eq "list") {',
  '    $list = @($s.GetInstalledVoices() | Where-Object { $_.Enabled } | ForEach-Object { $i = $_.VoiceInfo; [pscustomobject]@{ name = $i.Name; locale = $i.Culture.Name; gender = "$($i.Gender)" } })',
  '    [Console]::OutputEncoding = [Text.Encoding]::UTF8',
  '    ConvertTo-Json -InputObject $list -Compress',
  '  } else {',
  '    $s.SelectVoice([string]$a.voice)',
  '    $s.Rate = [int]$a.rate',
  '    $s.Volume = [int]$a.volume',
  '    $s.SetOutputToWaveFile([string]$a.out)',
  '    $s.Speak([string]$a.text)',
  '  }',
  '} catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 } finally { $s.Dispose() }',
].join('\n');

const runPowerShell = (script, deps = {}) => new Promise((resolve, reject) => {
  const encoded = Buffer.from(script, 'utf16le').toString('base64');
  (deps.execFile || execFile)('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
    { windowsHide: true, timeout: 180000, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        // PowerShell may wrap stderr as CLIXML; keep the plain lines only.
        const line = String(stderr || error.message).split('\n').map((entry) => entry.trim())
          .find((entry) => entry && !entry.startsWith('#< CLIXML') && !entry.startsWith('<Objs'));
        reject(new Error(line || 'PowerShell failed.'));
      } else resolve(String(stdout));
    });
});

const withArgsFile = async (args, task) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-wintts-'));
  const argsPath = path.join(dir, 'args.json');
  try {
    await fs.writeFile(argsPath, JSON.stringify(args), 'utf8');
    return await task(argsPath, dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
};

/** Percent speed (-50..+100) to the SAPI rate scale (-10..+10); volume change (-50..+50) to 0..100. */
const toSapi = ({ rate = 0, volume = 0 }) => ({
  rate: Math.max(-10, Math.min(10, Math.round((Number(rate) || 0) / 10))),
  volume: Math.max(0, Math.min(100, Math.round(100 + (Number(volume) || 0)))),
});

const isSupported = () => process.platform === 'win32';

const listVoices = async (_payload = {}, deps = {}) => {
  if (!isSupported()) return { ok: false, error: 'Windows voices are only available on Windows.' };
  try {
    const out = await withArgsFile({ action: 'list' }, (argsPath) => runPowerShell(buildScript(argsPath), deps));
    const parsed = JSON.parse(out.trim() || '[]');
    const voices = (Array.isArray(parsed) ? parsed : [parsed]).filter((voice) => voice && typeof voice.name === 'string')
      .map((voice) => ({ name: voice.name, locale: String(voice.locale || ''), gender: voice.gender === 'Female' ? 'Female' : voice.gender === 'Male' ? 'Male' : 'Neutral' }));
    return { ok: true, voices };
  } catch (error) {
    return { ok: false, error: `Could not list Windows voices: ${error instanceof Error ? error.message : String(error)}` };
  }
};

const synthesize = async ({ text, voice, rate = 0, volume = 0 } = {}, deps = {}) => {
  if (!isSupported()) return { ok: false, error: 'Windows voices are only available on Windows.' };
  const clean = String(text || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ').trim();
  if (!clean) return { ok: false, error: 'There is no text to speak.' };
  if (clean.length > MAX_TEXT_CHARS) return { ok: false, error: `Text is too long for one clip (${clean.length} characters, at most ${MAX_TEXT_CHARS}).` };
  if (typeof voice !== 'string' || !voice.trim() || voice.length > 120) return { ok: false, error: 'Choose a Windows voice.' };
  try {
    const bytes = await withArgsFile({ action: 'speak', text: clean, voice, ...toSapi({ rate, volume }), out: '' }, async (argsPath, dir) => {
      const out = path.join(dir, `${crypto.randomUUID()}.wav`);
      await fs.writeFile(argsPath, JSON.stringify({ action: 'speak', text: clean, voice, ...toSapi({ rate, volume }), out }), 'utf8');
      await runPowerShell(buildScript(argsPath), deps);
      return fs.readFile(out);
    });
    if (!bytes.length) return { ok: false, error: 'Windows speech made an empty file.' };
    return { ok: true, bytes: new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength), mimeType: 'audio/wav' };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: /no matching voice|SelectVoice|voice was disabled/i.test(message) ? `The Windows voice "${voice}" is not installed or not enabled.` : `Windows speech failed: ${message}` };
  }
};

const registerWindowsTtsIpc = (ipcMain) => {
  ipcMain.handle('windowsTts:listVoices', (_event, payload) => listVoices(payload || {}));
  ipcMain.handle('windowsTts:synthesize', (_event, payload) => synthesize(payload || {}));
};

module.exports = { registerWindowsTtsIpc, listVoices, synthesize, _test: { buildScript, toSapi, psQuote } };
