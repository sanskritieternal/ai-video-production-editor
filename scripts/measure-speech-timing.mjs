// How well captions placed on the speech of a clip match where the words really are, measured on real speech.
// Windows only: the Windows desktop voices (System.Speech) read some texts to WAV files and report where each word starts (their own
// progress events); the plain estimate (words spread over the whole file) and the estimate placed on the detected speech are both
// compared with those starts. The voices count their positions as if the audio were 16 kHz whatever its real rate, so the positions are
// rescaled by rate / 16000 (seen: the last word of a 22 kHz clip started after the clip had ended). English voices only, a rough truth.
//   node scripts/measure-speech-timing.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

if (process.platform !== 'win32') { console.log('This measurement needs the Windows desktop voices (System.Speech); nothing was measured.'); process.exit(0); }

const base = new URL('../src/services/', import.meta.url).href;
const { analyzeSpeechRuns } = await import(base + 'voiceSpeechMap.ts');
const { estimateFromRuns, estimateWordTimings, scriptTokens } = await import(base + 'voiceTiming.ts');

const dir = mkdtempSync(join(tmpdir(), 'speech-timing-'));
const ps1 = join(dir, 'speak.ps1');
writeFileSync(ps1, `param([string]$Text, [string]$Out, [string]$Voice = '')
Add-Type -AssemblyName System.Speech
Add-Type -ReferencedAssemblies System.Speech -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Speech.Synthesis;
public static class SapiRun {
  public static string Run(string text, string path, string voice) {
    var s = new SpeechSynthesizer();
    if (!string.IsNullOrEmpty(voice)) s.SelectVoice(voice);
    s.SetOutputToWaveFile(path);
    var list = new List<string>();
    s.SpeakProgress += (o, e) => list.Add(e.Text + "\\t" + e.AudioPosition.TotalSeconds.ToString("F3", System.Globalization.CultureInfo.InvariantCulture));
    s.Speak(text);
    s.Dispose();
    return string.Join("\\n", list);
  }
}
"@
[SapiRun]::Run($Text, $Out, $Voice)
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

const TEXTS = [
  'The old lighthouse keeper looked at the sea, and the sea looked back at him without a word.',
  'Hello there. How are you today? I hope the journey was not too long, because we have a lot to talk about.',
  'First, open the box. Second, take out the small blue cable. Finally, plug it in and wait for the light.',
  'Meera walked home slowly; the streets were quiet, the shops were closed, and the rain had just stopped.',
  'It was late. Nobody was there. She waited anyway, listening to the clock on the wall.',
  'Welcome to the show. Today we will talk about three simple ideas that can change how you work every single day.',
];

const mean = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;
const rows = [];
for (const voice of installed) {
  for (const [index, text] of TEXTS.entries()) {
    const file = join(dir, `clip-${rows.length}.wav`);
    const raw = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1, '-Text', text, '-Out', file, '-Voice', voice], { encoding: 'utf8' });
    const { samples, rate } = readWav(file);
    const truth = raw.split(/\r?\n/).filter(Boolean).map((line) => Number(line.split('\t')[1]) / (rate / 16000));
    const duration = samples.length / rate;
    const plain = estimateWordTimings(text, duration, 0.1);
    const placed = estimateFromRuns(text, analyzeSpeechRuns(samples, rate), duration);
    if (truth.length !== scriptTokens(text).length || placed.length !== truth.length) { rows.push({ voice, index, skipped: true }); continue; }
    const plainError = truth.map((start, i) => Math.abs(plain[i].start - start));
    const placedError = truth.map((start, i) => Math.abs(placed[i].start - start));
    rows.push({ voice, index, words: truth.length, plainMean: mean(plainError), placedMean: mean(placedError), plainWorst: Math.max(...plainError), placedWorst: Math.max(...placedError) });
  }
}
const done = rows.filter((row) => !row.skipped);
for (const row of done) console.log(`${row.voice.padEnd(26)} text ${row.index + 1}  ${String(row.words).padStart(2)} words  mean error: plain ${row.plainMean.toFixed(3)} s, on the speech ${row.placedMean.toFixed(3)} s   worst: plain ${row.plainWorst.toFixed(2)} s, on the speech ${row.placedWorst.toFixed(2)} s`);
console.log(`\n${done.length} of ${rows.length} clips measured. Mean error of a word's start: plain ${mean(done.map((row) => row.plainMean)).toFixed(3)} s, placed on the speech ${mean(done.map((row) => row.placedMean)).toFixed(3)} s. Worst word: plain ${Math.max(...done.map((row) => row.plainWorst)).toFixed(2)} s, placed ${Math.max(...done.map((row) => row.placedWorst)).toFixed(2)} s.`);
