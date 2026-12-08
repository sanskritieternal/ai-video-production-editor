/**
 * The presenter's audio: the reel's voice clips laid at their places into ONE audio file (voice only, no music), the file the
 * talking-avatar provider is sent. Built with ffmpeg from the same plan the reel's own sound uses (src/reel/reelMix.ts), so the
 * presenter's lips line up with the voice that is heard in the reel. Pure of Electron, so it runs under node's test runner.
 *
 *   buildPresenterAudio({ track, outPath, ffmpegPath? }) -> Promise<{ path, seconds }>
 *
 * `track` is a ReelVoiceTrack whose clips have absolute file urls (see prepareReelJob in reel-ipc.js).
 */

const path = require('path');
const { execFile } = require('child_process');
const { resolveFfmpegPath } = require('./studio-render');
const { planReelMix, buildMixCommand } = require('../src/reel/reelMix.ts');
const { presenterAudioSeconds } = require('../src/reel/presenter.ts');
const { localOnlyInputs } = require('./ffmpeg-protocols');

const buildPresenterAudio = ({ track, outPath, ffmpegPath }) => new Promise((resolve, reject) => {
  if (!outPath || !path.isAbsolute(outPath)) return reject(new Error('The presenter audio needs an absolute output path.'));
  const seconds = presenterAudioSeconds(track);
  if (!seconds) return reject(new Error('There is no voice to send to the presenter.'));
  // Only the voice, cut at the end of the last clip (the silent tail is not sent, and not paid for).
  const plan = { ...planReelMix(track, null), totalSeconds: seconds };
  const sound = buildMixCommand(plan);
  if (!sound) return reject(new Error('There is no voice to send to the presenter.'));
  const args = ['-y', '-v', 'error', '-nostdin'];
  for (const input of sound.inputs) args.push('-i', input);
  args.push('-filter_complex', sound.filterComplex, '-map', sound.map, '-ac', '1', '-ar', '44100', '-c:a', 'pcm_s16le', outPath);
  execFile(ffmpegPath || resolveFfmpegPath(), localOnlyInputs(args), { windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (error, _out, stderr) => {
    if (error) reject(new Error(`The presenter audio could not be made: ${String(stderr || error.message).trim().split('\n').slice(-2).join(' ')}`));
    else resolve({ path: outPath, seconds });
  });
});

module.exports = { buildPresenterAudio };
