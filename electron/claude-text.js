// Bounded text completion through Claude Code's own sign-in, in headless mode.
// No project folder, no tools, no settings files and no saved session: the CLI runs in an empty temp folder with
// every built-in tool switched off, the request goes in on stdin, and the answer is read from stdout.

const { spawn: nodeSpawn } = require('child_process');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { findBinary, pathWithExtras } = require('./agent-binary');

const active = new Map();
const INSTRUCTION = 'You are a text completion engine for a film production editor. Return only the requested result. Do not run tools or inspect files.';

const IMAGE_INSTRUCTION = 'You are a picture checker for a film production editor. Look only at the pictures given in the message and answer the question. Return only the requested result. Do not run tools or inspect files.';
const MAX_IMAGES = 16;
const MAX_IMAGE_CHARS = 12000000;
const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

const buildArgs = () => ['-p', '--output-format', 'text', '--tools', '', '--no-session-persistence', '--setting-sources', '', '--append-system-prompt', INSTRUCTION];

/** The same headless call with pictures: the message goes in as one stream-json line and the answer is read from the result line. */
const buildImageArgs = () => ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--tools', '', '--no-session-persistence', '--setting-sources', '', '--append-system-prompt', IMAGE_INSTRUCTION];

/** One user message with the text first and then each picture as an image block (label lines stay in the text). */
function buildImageMessage(prompt, images) {
  const content = [{ type: 'text', text: String(prompt) }];
  images.forEach((image, index) => {
    if (image.label) content.push({ type: 'text', text: `Image ${index + 1}: ${image.label}` });
    content.push({ type: 'image', source: { type: 'base64', media_type: image.mimeType, data: image.base64 } });
  });
  return JSON.stringify({ type: 'user', message: { role: 'user', content } }) + '\n';
}

/** Check the pictures a request carries; returns them cleaned or throws a sentence. */
function cleanImages(images) {
  if (!Array.isArray(images) || images.length === 0) return [];
  if (images.length > MAX_IMAGES) throw new Error(`Too many pictures for one request (${images.length}; the limit is ${MAX_IMAGES}).`);
  return images.map((image, index) => {
    const base64 = image && typeof image.base64 === 'string' ? image.base64.replace(/^data:[^;]+;base64,/, '') : '';
    const mimeType = image && typeof image.mimeType === 'string' ? image.mimeType.toLowerCase().replace('image/jpg', 'image/jpeg') : 'image/png';
    if (!base64) throw new Error(`Picture ${index + 1} is empty.`);
    if (base64.length > MAX_IMAGE_CHARS) throw new Error(`Picture ${index + 1} is too large to send (over 9 MB).`);
    if (!IMAGE_TYPES.has(mimeType)) throw new Error(`Picture ${index + 1} has a type Claude cannot read (${mimeType}).`);
    return { base64, mimeType, label: image && typeof image.label === 'string' ? image.label.slice(0, 300) : '' };
  });
}

/** The answer in the last result line of the stream, or an error sentence when the run ended in one. */
function parseImageResult(output) {
  let result = null;
  for (const line of String(output || '').split(/\r?\n/)) {
    if (!line.trim().startsWith('{')) continue;
    try {
      const entry = JSON.parse(line);
      if (entry && entry.type === 'result') result = entry;
    } catch { /* not a JSON line */ }
  }
  if (!result) return { error: 'Claude Code returned no result.' };
  if (result.is_error) return { error: describeFailure(String(result.result || result.subtype || ''), 1) };
  const text = typeof result.result === 'string' ? result.result.trim() : '';
  return text ? { text } : { error: 'Claude Code returned an empty response.' };
}

/** One sentence for the user instead of the CLI's raw output. */
function describeFailure(text, code) {
  const raw = String(text || '');
  if (/not logged in|please run \/login|invalid api key|authentication|unauthori[sz]ed|\b401\b|credit balance|oauth token/i.test(raw)) {
    return 'Claude Code is not signed in or its sign-in was refused. Run `claude` in a terminal once and sign in, or choose another text provider.';
  }
  const line = raw.split(/\r?\n/).map((entry) => entry.trim()).filter(Boolean).pop() || `exit ${code}`;
  return `Claude Code text request failed: ${line.slice(0, 300)}`;
}

async function generate({ prompt, requestId, timeoutMs, images } = {}, deps = {}) {
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 1500000) throw new Error('Invalid pipeline text request.');
  const pictures = cleanImages(images);
  const binary = deps.findBinary ? deps.findBinary('claude') : findBinary('claude');
  if (!binary) throw new Error('Claude Code is not installed. Open Settings → Local agents.');
  const spawn = deps.spawn || nodeSpawn;
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'avpe-claude-text-'));
  try {
    return await new Promise((resolve, reject) => {
      const env = { ...process.env, PATH: pathWithExtras() };
      delete env.ELECTRON_RUN_AS_NODE;
      delete env.CLAUDECODE;
      const child = spawn(binary, pictures.length ? buildImageArgs() : buildArgs(), { cwd, env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
      const id = typeof requestId === 'string' && requestId ? requestId : `claude-text-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      active.set(id, child);
      let output = '';
      let errors = '';
      let overflow = false;
      const limit = Math.min(600000, Math.max(1000, Number(timeoutMs) || 600000));
      const timer = setTimeout(() => { child.kill(); reject(new Error(`Claude Code text request timed out after ${Math.round(limit / 1000)} seconds.`)); }, limit);
      child.stdout.on('data', (chunk) => { output += chunk.toString(); if (output.length > 8000000) { overflow = true; child.kill(); } });
      child.stderr.on('data', (chunk) => { errors = (errors + chunk.toString()).slice(-4000); });
      child.on('error', (error) => { clearTimeout(timer); active.delete(id); reject(error); });
      child.on('close', (code) => {
        clearTimeout(timer);
        active.delete(id);
        if (overflow) return reject(new Error('Claude Code response exceeded the text limit.'));
        if (child.__pipelineCancelled) return reject(new Error('Pipeline text request cancelled.'));
        if (code !== 0) return reject(new Error(describeFailure(errors || output, code)));
        if (pictures.length) {
          const parsed = parseImageResult(output);
          return parsed.error ? reject(new Error(parsed.error)) : resolve({ text: parsed.text });
        }
        if (!output.trim()) return reject(new Error('Claude Code returned an empty response.'));
        return resolve({ text: output.trim() });
      });
      child.stdin.on('error', () => {});
      child.stdin.end(pictures.length ? buildImageMessage(prompt, pictures) : prompt);
    });
  } finally {
    await fs.rm(cwd, { recursive: true, force: true });
  }
}

function cancel({ requestId } = {}) {
  const child = active.get(requestId);
  if (!child) return { ok: false };
  active.delete(requestId);
  child.__pipelineCancelled = true;
  child.kill();
  return { ok: true };
}

module.exports = { generate, cancel, buildArgs, buildImageArgs, buildImageMessage, cleanImages, parseImageResult, describeFailure };
