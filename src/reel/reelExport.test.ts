import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CAPTION_STYLE, REEL_FORMAT, buildExportArgs, buildReelCaptions } from './reelExport.ts';
import { buildMixCommand, planReelMix } from './reelMix.ts';
import { layoutVoiceTrack } from './reelVoice.ts';
import { ownScriptToLines } from './linePlanner.ts';
import { getCaptionStyle } from '../captionStyles/captionStyles.ts';

const LINES = ownScriptToLines('Stop scrolling right now. Productivity is simpler than people believe.', 6);
const spoken = LINES.map((line, i) => ({ url: `C:/t/line${i}.mp3`, duration: 2, wordTimings: line.text.split(' ').map((text, k, all) => ({ text, start: (k * 2) / all.length, end: ((k + 1) * 2) / all.length - 0.02 })) }));
const track = layoutVoiceTrack(LINES, spoken);

test('a presenter is a fourth kind of input: cut to a rounded square, laid over the picture, under the captions, and ended with the picture still showing', () => {
  const mix = planReelMix(track, null);
  const box = { x: 40, y: 300, width: 200, height: 200, shape: 'circle' as const, cornerRadius: 100 };
  const args = buildExportArgs({ outPath: 'C:/out/reel.mp4', width: 540, height: 960, fps: 30, totalSeconds: track.totalSeconds, captionsFile: 'captions.ass', mix, presenter: { file: 'C:/t/presenter.mp4', box } });
  const sound = buildMixCommand(mix, { inputOffset: 1 })!;
  const inputs = args.reduce<string[]>((all, arg, i) => (arg === '-i' ? [...all, args[i + 1]] : all), []);
  assert.equal(inputs[inputs.length - 1], 'C:/t/presenter.mp4', 'the presenter comes after the voice clips');
  const graph = args[args.indexOf('-filter_complex') + 1];
  assert.ok(graph.includes(`[${1 + sound.inputs.length}:v]scale=200:200`), 'reads the presenter input');
  assert.ok(graph.includes('[0:v][pres]overlay=40:300:eof_action=pass'));
  assert.ok(graph.indexOf('overlay=') < graph.indexOf('ass=captions.ass'), 'captions are drawn over the presenter');
  assert.ok(graph.includes('geq=') && graph.includes('hypot('));
  assert.ok(args.includes('[vout]') && args.includes('[aout]'), 'the presenter adds no sound of its own');
  const without = buildExportArgs({ outPath: 'C:/out/reel.mp4', width: 540, height: 960, fps: 30, totalSeconds: track.totalSeconds, mix });
  assert.ok(!without.join(' ').includes('[pres]'));
});

test('the format is 1080x1920 at 30 frames a second, and each look has a caption look that exists', () => {
  assert.deepEqual({ ...REEL_FORMAT }, { width: 1080, height: 1920, fps: 30 });
  for (const id of Object.values(DEFAULT_CAPTION_STYLE)) assert.equal(getCaptionStyle(id).id, id);
});

test('the arguments read raw frames from stdin, burn captions, mix the sound and end with the output path', () => {
  const mix = planReelMix(track, { url: 'C:/t/bed.mp3' });
  const args = buildExportArgs({ outPath: 'C:/out/reel.mp4', width: 1080, height: 1920, fps: 30, totalSeconds: track.totalSeconds, captionsFile: 'captions.ass', mix });
  assert.equal(args[args.length - 1], 'C:/out/reel.mp4');
  assert.deepEqual(args.slice(args.indexOf('-f'), args.indexOf('-f') + 8), ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1080x1920', '-r', '30']);
  assert.ok(args.includes('pipe:0'));
  const inputs = args.flatMap((arg, i) => (args[i - 1] === '-i' ? [arg] : []));
  assert.deepEqual(inputs, ['pipe:0', ...track.clips.map((c) => c.url), 'C:/t/bed.mp3']);
  const filter = args[args.indexOf('-filter_complex') + 1];
  assert.match(filter, /^\[0:v\]ass=captions\.ass,format=yuv420p\[vout\];/);
  assert.match(filter, /\[1:a\]aresample/, 'the first sound input is number 1: the picture is 0');
  assert.match(filter, new RegExp(`\\[${inputs.length - 1}:a\\].*aloop`), 'the bed is the last input');
  assert.ok(args.includes('[vout]') && args.includes('[aout]'));
  assert.ok(args.includes('libx264') && args.includes('aac') && args.includes('+faststart'));
});

test('without captions or sound the arguments have neither', () => {
  const args = buildExportArgs({ outPath: 'C:/out/reel.mp4', width: 540, height: 960, fps: 30, totalSeconds: 3, mix: { totalSeconds: 3, voice: [] } });
  const filter = args[args.indexOf('-filter_complex') + 1];
  assert.equal(filter, '[0:v]format=yuv420p[vout]');
  assert.ok(args.includes('-an'));
  assert.ok(!args.includes('[aout]'));
});

test('the sound input offset moves every input number', () => {
  const plan = planReelMix(track, { url: 'bed.mp3' });
  const zero = buildMixCommand(plan)!;
  const one = buildMixCommand(plan, { inputOffset: 1 })!;
  assert.deepEqual(zero.inputs, one.inputs);
  assert.match(zero.filterComplex, /^\[0:a\]/);
  assert.match(one.filterComplex, /^\[1:a\]/);
});

test('captions come from the voice word times in the chosen look, and are null when off or when there are no words', () => {
  const ass = buildReelCaptions(track, 'clean-white', 1080, 1920)!;
  assert.match(ass, /PlayResY: 1920/);
  assert.match(ass, /Style: Default,Segoe UI,/);
  assert.ok(ass.includes('Stop') || ass.includes('Hello') || /Dialogue:/.test(ass));
  assert.equal(buildReelCaptions(track, null, 1080, 1920), null);
  assert.equal(buildReelCaptions({ ...track, words: [] }, 'clean-white', 1080, 1920), null);
});
