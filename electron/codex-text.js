// Bounded text completion using the user's CLI login. No project directory,
// MCP registration, file tools or token extraction is involved.
const { spawn } = require('child_process');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { findBinary, pathWithExtras } = require('./agent-binary');
const active = new Map();

const buildArgs = () => ['exec', '--ignore-user-config', '--ephemeral', '--skip-git-repo-check', '--sandbox', 'read-only',
  '-c', 'features.shell_tool=false', '-c', 'web_search="disabled"', '-c', 'project_doc_max_bytes=0', '--color', 'never', '-'];

async function generate({ prompt, requestId, timeoutMs } = {}) {
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 1500000) throw new Error('Invalid pipeline text request.');
  const binary = findBinary('codex');
  if (!binary) throw new Error('Codex CLI is not installed. Open Settings → Local agents.');
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'avpe-text-'));
  try {
    return await new Promise((resolve, reject) => {
      const env = { ...process.env, PATH: pathWithExtras() };
      delete env.ELECTRON_RUN_AS_NODE;
      const child = spawn(binary, buildArgs(), { cwd, env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
      const id = typeof requestId === 'string' && requestId ? requestId : `text-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      active.set(id, child);
      let output = '', errors = '', overflow = false;
      const boundedTimeout = Math.min(600000, Math.max(1000, Number(timeoutMs) || 600000));
      const timer = setTimeout(() => { child.kill(); reject(new Error(`Codex text request timed out after ${Math.round(boundedTimeout / 1000)} seconds.`)); }, boundedTimeout);
      child.stdout.on('data', chunk => { output += chunk.toString(); if (output.length > 8000000) { overflow = true; child.kill(); } });
      child.stderr.on('data', chunk => { errors = (errors + chunk.toString()).slice(-2000); });
      child.on('error', error => { clearTimeout(timer); reject(error); });
      child.on('close', code => {
        clearTimeout(timer);
        active.delete(id);
        if (overflow) return reject(new Error('Codex response exceeded the text limit.'));
        if (child.__pipelineCancelled) return reject(new Error('Pipeline text request cancelled.'));
        if (code !== 0) return reject(new Error(`Codex text request failed: ${errors || `exit ${code}`}`));
        if (!output.trim()) return reject(new Error('Codex returned an empty response.'));
        resolve({ text: output.trim() });
      });
      child.stdin.on('error', () => {});
      child.stdin.end('You are a text completion engine for a film production editor. Return only the requested result. Do not run tools or inspect files.\n\n' + prompt);
    });
  } finally { await fs.rm(cwd, { recursive: true, force: true }); }
}
function cancel({ requestId } = {}) {
  const child = active.get(requestId);
  if (!child) return { ok: false };
  active.delete(requestId);
  child.__pipelineCancelled = true;
  child.kill();
  return { ok: true };
}
module.exports = { generate, cancel, buildArgs };
