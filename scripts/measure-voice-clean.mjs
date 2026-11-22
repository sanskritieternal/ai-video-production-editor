// Does Clean voice do what it says on real speech? Windows only: the Windows desktop voices (System.Speech) read some texts, mains hum and
// low rumble are added to the recording, the clip is cleaned, and what changed is measured with a correlation written here (it shares no
// code with the cleaner): the hum in a pause before and after, the voice's level before and after, the rumble before and after.
//   node scripts/measure-voice-clean.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

if (process.platform !== 'win32') { console.log('This measurement needs the Windows desktop voices (System.Speech); nothing was measured.'); process.exit(0); }

const base = new URL('../src/services/', import.meta.url).href;
const { cleanVoice, findHum } = await import(base + 'voiceClean.ts');
const { analyzeSpeechRuns } = await import(base + 'voiceSpeechMap.ts');

const dir = mkdtempSync(join(tmpdir(), 'voice-clean-'));
const ps1 = join(dir, 'speak.ps1');
writeFileSync(ps1, `param([string]$Text, [string]$Out, [string]$Voice = '')
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
if ($Voice) { $s.SelectVoice($Voice) }
$s.SetOutputToWaveFile($Out)
$s.Speak($Text)
$s.Dispose()
`);
const installed = execFileSync('powershell', ['-NoProfile', '-Command', 'Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like "en-*" } | ForEach-Object { $_.VoiceInfo.Name }'], { encoding: 'utf8' }).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
if (!installed.length) { console.log('No English Windows desktop voice is installed; nothing was measured.'); process.exit(0); }

const readWav = (file) => {
  const buffer = readFileSync(file);
  let position = 12; let format = null; let data = null;
  while (position + 8 <= buffer.length) {
    const id = buffer.toString('ascii', position, position + 4); const size = buffer.readUInt32LE(position + 4);
    if (id === 'fmt ') format = { channels: buffer.readUInt16LE(position + 10), rate: buffer.readUInt32LE(position + 12) };
    if (id === 'data') { data = buffer.subarray(position + 8, position + 8 + size); break; }
    position += 8 + size + (size % 2);
  }
  const frames = data.length / 2 / format.channels;
  const samples = new Float32Array(frames);
  for (let i = 0; i < frames; i += 1) samples[i] = data.readInt16LE(i * format.channels * 2) / 32768;
  return { samples, rate: format.rate };
};

/** The amplitude of one frequency in a stretch: a plain correlation with a Hann window. */
const amplitudeAt = (samples, rate, hz, from, to) => {
  let re = 0; let im = 0; let windowSum = 0;
  const n = to - from;
  for (let i = 0; i < n; i += 1) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    const angle = (2 * Math.PI * hz * (from + i)) / rate;
    re += samples[from + i] * w * Math.cos(angle); im += samples[from + i] * w * Math.sin(angle); windowSum += w;
  }
  return (2 * Math.hypot(re, im)) / windowSum;
};
const db = (value) => 20 * Math.log10(Math.max(value, 1e-12));
const rms = (samples, from, to) => { let sum = 0; for (let i = from; i < to; i += 1) sum += samples[i] * samples[i]; return Math.sqrt(sum / Math.max(1, to - from)); };

const TEXTS = [
  'The old lighthouse keeper looked at the sea. The sea looked back at him without a word. Nobody came.',
  'Hello there. How are you today? I hope the journey was not too long. We have a lot to talk about.',
  'First, open the box. Second, take out the small blue cable. Finally, plug it in and wait for the light.',
];

const rows = [];
for (const voice of installed) {
  for (const [index, text] of TEXTS.entries()) {
    const file = join(dir, `clip-${rows.length}.wav`);
    execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1, '-Text', text, '-Out', file, '-Voice', voice], { encoding: 'utf8' });
    const { samples: clean, rate } = readWav(file);
    // Put the recording in a room with mains: hum at 50 Hz and two harmonics at -38 dBFS, and rumble at 25 Hz at -28 dBFS, plus a little hiss.
    const dirty = clean.slice();
    let seed = 3;
    for (let i = 0; i < dirty.length; i += 1) {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      dirty[i] += 0.0125 * Math.sin((2 * Math.PI * 50 * i) / rate) + 0.01 * Math.sin((2 * Math.PI * 100 * i) / rate + 1) + 0.006 * Math.sin((2 * Math.PI * 150 * i) / rate + 2)
        + 0.04 * Math.sin((2 * Math.PI * 25 * i) / rate) + 0.0006 * (seed / 4294967296 - 0.5);
    }
    const runs = analyzeSpeechRuns(clean, rate);
    // The longest pause between two stretches of speech, for the hum; the first stretch of speech, for the voice.
    let pause = null;
    for (let i = 1; i < runs.length; i += 1) { const gap = { from: Math.round(runs[i - 1].end * rate), to: Math.round(runs[i].start * rate) }; if (!pause || gap.to - gap.from > pause.to - pause.from) pause = gap; }
    if (!pause || pause.to - pause.from < rate * 0.5) { rows.push({ voice, index, skipped: 'no pause long enough' }); continue; }
    const found = findHum(dirty, rate);
    const { samples: cleaned, report } = cleanVoice(dirty, rate, { targetLufs: null });
    const margin = Math.round(rate * 0.1);
    const window = [pause.from + margin, pause.to - margin];
    const humBefore = [50, 100, 150].map((hz) => db(amplitudeAt(dirty, rate, hz, ...window)));
    const humAfter = [50, 100, 150].map((hz) => db(amplitudeAt(cleaned, rate, hz, ...window)));
    const speech = [Math.round(runs[0].start * rate), Math.round(runs[0].end * rate)];
    const rumbleBefore = db(amplitudeAt(dirty, rate, 25, 0, dirty.length)); const rumbleAfter = db(amplitudeAt(cleaned, rate, 25, 0, dirty.length));
    rows.push({
      voice, index, found: found.lines.map((line) => line.frequency).join('/'), humDown: humBefore.map((value, i) => value - humAfter[i]),
      rumbleDown: rumbleBefore - rumbleAfter, voiceChange: db(rms(cleaned, ...speech)) - db(rms(dirty, ...speech)), voiceVsOriginal: db(rms(cleaned, ...speech)) - db(rms(clean, ...speech)), notes: report.notes.length,
    });
  }
}
const done = rows.filter((row) => !row.skipped);
for (const row of rows) {
  if (row.skipped) { console.log(`${row.voice.padEnd(26)} text ${row.index + 1}  skipped: ${row.skipped}`); continue; }
  console.log(`${row.voice.padEnd(26)} text ${row.index + 1}  hum found at ${row.found || 'nothing'} Hz; hum down ${row.humDown.map((v) => v.toFixed(0)).join('/')} dB (50/100/150); rumble down ${row.rumbleDown.toFixed(0)} dB; voice level ${row.voiceChange >= 0 ? '+' : ''}${row.voiceChange.toFixed(2)} dB against the dirty clip, ${row.voiceVsOriginal >= 0 ? '+' : ''}${row.voiceVsOriginal.toFixed(2)} dB against the clean original`);
}
const mean = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;
console.log(`\n${done.length} of ${rows.length} clips measured. Hum down by ${mean(done.flatMap((row) => row.humDown)).toFixed(0)} dB on average (worst ${Math.min(...done.flatMap((row) => row.humDown)).toFixed(0)} dB); rumble down ${mean(done.map((row) => row.rumbleDown)).toFixed(0)} dB; the voice's level moved by ${mean(done.map((row) => Math.abs(row.voiceVsOriginal))).toFixed(2)} dB on average against the clean original (worst ${Math.max(...done.map((row) => Math.abs(row.voiceVsOriginal))).toFixed(2)} dB).`);
