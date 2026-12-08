const fs = require('fs/promises');
const fsSync = require('fs');
const path = require('path');
const { fileURLToPath, pathToFileURL } = require('url');
const { spawn } = require('child_process');
const { localOnlyInputs } = require('./ffmpeg-protocols');

const activeFinishes = new Map();
const VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.mkv', '.webm', '.m4v']);

const clampEven = (value, fallback, min, max) => {
  const number = Number.isFinite(Number(value)) ? Number(value) : fallback;
  const bounded = Math.max(min, Math.min(max, Math.round(number)));
  return bounded % 2 === 0 ? bounded : bounded - 1;
};

const localPathFromInput = (value) => {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Every finishing source needs a local file path.');
  if (/^https?:/i.test(value)) throw new Error('Remote URLs must be saved into the project before finishing.');
  if (/^file:/i.test(value)) return path.resolve(fileURLToPath(value));
  if (!path.isAbsolute(value)) throw new Error('Finishing sources must use absolute local paths.');
  return path.resolve(value);
};

const normalizeFinishRequest = (payload) => {
  const projectPath = path.resolve(String(payload?.projectPath || ''));
  if (!path.isAbsolute(projectPath) || !fsSync.existsSync(projectPath) || !fsSync.statSync(projectPath).isDirectory()) {
    throw new Error('Save the project before running native finishing.');
  }
  if (!Array.isArray(payload?.sources) || payload.sources.length < 2 || payload.sources.length > 100) {
    throw new Error('Native finishing requires 2–100 saved video sources.');
  }
  const sources = payload.sources.map((source, index) => {
    const filePath = localPathFromInput(source?.path || source?.url);
    if (!VIDEO_EXTENSIONS.has(path.extname(filePath).toLowerCase())) throw new Error(`Source ${index + 1} is not a supported video file.`);
    if (!fsSync.existsSync(filePath) || !fsSync.statSync(filePath).isFile()) throw new Error(`Source ${index + 1} is unavailable on disk.`);
    const slotDuration = source?.slotDuration == null ? null : Math.max(0.1, Math.min(600, Number(source.slotDuration) || 0));
    return { id: String(source?.id || `source-${index + 1}`), path: filePath, slotDuration };
  });
  const jobId = String(payload?.jobId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!jobId) throw new Error('Native finishing requires a stable job ID.');
  const requestedName = String(payload?.outputName || 'nodes-finished.mp4').replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').trim();
  const outputBase = path.basename(requestedName, path.extname(requestedName)).replace(/^[.\-\s]+/, '') || 'nodes-finished';
  const outputName = `${outputBase}.mp4`;
  return {
    jobId,
    projectPath,
    sources,
    outputName,
    width: clampEven(payload?.settings?.width, 1080, 240, 3840),
    height: clampEven(payload?.settings?.height, 1920, 240, 3840),
    fps: Math.max(1, Math.min(60, Math.round(Number(payload?.settings?.fps) || 24))),
  };
};

const parseProbeText = (text) => {
  const duration = text.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/i);
  return {
    hasAudio: /Stream[^\n]+Audio:/i.test(text),
    duration: duration ? Number(duration[1]) * 3600 + Number(duration[2]) * 60 + Number(duration[3]) : null,
  };
};

const runProcess = (binary, args, state, onStderr) => new Promise((resolve, reject) => {
  if (state.cancelled) return reject(Object.assign(new Error('Native finishing cancelled.'), { code: 'CANCELLED' }));
  const child = spawn(binary, localOnlyInputs(args), { windowsHide: true });
  state.child = child;
  let stderr = '';
  child.stderr.on('data', (chunk) => {
    const text = String(chunk);
    stderr += text;
    onStderr?.(text);
  });
  child.on('error', reject);
  child.on('close', (code) => {
    state.child = null;
    if (state.cancelled) return reject(Object.assign(new Error('Native finishing cancelled.'), { code: 'CANCELLED' }));
    if (code === 0) return resolve({ stderr });
    const failure = new Error(stderr.trim().split(/\r?\n/).slice(-4).join(' ') || `FFmpeg exited with code ${code}.`);
    failure.stderr = stderr;
    reject(failure);
  });
});

const probeSource = async (binary, sourcePath, state) => {
  try {
    const result = await runProcess(binary, ['-hide_banner', '-i', sourcePath, '-f', 'null', '-'], state);
    return parseProbeText(result.stderr);
  } catch (error) {
    if (error?.code === 'CANCELLED') throw error;
    return parseProbeText(error?.stderr || (error instanceof Error ? error.message : String(error)));
  }
};

const buildNormalizeArgs = ({ source, probe, targetPath, width, height, fps }) => {
  const duration = source.slotDuration || probe.duration;
  if (!duration || !Number.isFinite(duration)) throw new Error(`Could not determine the duration of ${path.basename(source.path)}.`);
  const videoFilter = `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${fps},tpad=stop_mode=clone:stop_duration=${duration},trim=duration=${duration}`;
  const args = ['-y', '-hide_banner', '-i', source.path];
  if (!probe.hasAudio) args.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000');
  args.push('-map', '0:v:0', '-map', probe.hasAudio ? '0:a:0' : '1:a:0', '-vf', videoFilter, '-af', `apad,atrim=duration=${duration}`, '-r', String(fps), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ar', '48000', '-ac', '2', '-t', String(duration), '-movflags', '+faststart', targetPath);
  return { args, duration };
};

const finishNodeVideos = async (payload, { ffmpegPath, onProgress } = {}) => {
  const request = normalizeFinishRequest(payload);
  if (!ffmpegPath) throw new Error('FFmpeg is unavailable in this installation.');
  if (activeFinishes.has(request.jobId)) throw new Error('This finishing job is already running.');
  const state = { child: null, cancelled: false };
  activeFinishes.set(request.jobId, state);
  const outputDir = path.join(request.projectPath, 'exports', 'nodes');
  const workDir = path.join(request.projectPath, '.node-finishing', request.jobId);
  const outputPath = path.join(outputDir, request.outputName);
  try {
    await fs.mkdir(outputDir, { recursive: true });
    await fs.rm(workDir, { recursive: true, force: true });
    await fs.mkdir(workDir, { recursive: true });
    const intermediates = [];
    for (let index = 0; index < request.sources.length; index += 1) {
      const source = request.sources[index];
      onProgress?.({ jobId: request.jobId, stage: 'probe', completed: index, total: request.sources.length, percent: Math.round(index / request.sources.length * 85) });
      const probe = await probeSource(ffmpegPath, source.path, state);
      const targetPath = path.join(workDir, `${String(index + 1).padStart(3, '0')}.mp4`);
      const plan = buildNormalizeArgs({ source, probe, targetPath, width: request.width, height: request.height, fps: request.fps });
      await runProcess(ffmpegPath, plan.args, state);
      intermediates.push(targetPath);
      onProgress?.({ jobId: request.jobId, stage: 'normalize', completed: index + 1, total: request.sources.length, percent: Math.round((index + 1) / request.sources.length * 85) });
    }
    const concatPath = path.join(workDir, 'concat.txt');
    await fs.writeFile(concatPath, intermediates.map((file) => `file '${file.replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');
    onProgress?.({ jobId: request.jobId, stage: 'concatenate', completed: request.sources.length, total: request.sources.length, percent: 90 });
    await runProcess(ffmpegPath, ['-y', '-hide_banner', '-f', 'concat', '-safe', '0', '-i', concatPath, '-c', 'copy', '-movflags', '+faststart', outputPath], state);
    onProgress?.({ jobId: request.jobId, stage: 'complete', completed: request.sources.length, total: request.sources.length, percent: 100, outputPath });
    return { ok: true, outputPath, outputUrl: pathToFileURL(outputPath).toString(), outputName: request.outputName };
  } catch (error) {
    return { ok: false, cancelled: error?.code === 'CANCELLED', error: error instanceof Error ? error.message : String(error) };
  } finally {
    if (state.child && !state.child.killed) state.child.kill();
    activeFinishes.delete(request.jobId);
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
};

const cancelNodeFinish = (jobId) => {
  const state = activeFinishes.get(String(jobId || ''));
  if (!state) return { ok: false, error: 'Finishing job is not running.' };
  state.cancelled = true;
  if (state.child && !state.child.killed) state.child.kill();
  return { ok: true };
};

module.exports = { finishNodeVideos, cancelNodeFinish, normalizeFinishRequest, parseProbeText, buildNormalizeArgs };
