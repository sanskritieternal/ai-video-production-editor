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

const buildArgs = () => ['-p', '--output-format', 'text', '--tools', '', '--no-session-persistence', '--setting-sources', '', '--append-system-prompt', INSTRUCTION];

/** One sentence for the user instead of the CLI's raw output. */
function describeFailure(text, code) {
  const raw = String(text || '');
  if (/not logged in|please run \/login|invalid api key|authentication|unauthori[sz]ed|\b401\b|credit balance|oauth token/i.test(raw)) {
    return 'Claude Code is not signed in or its sign-in was refused. Run `claude` in a terminal once and sign in, or choose another text provider.';
  }
  const line = raw.split(/\r?\n/).map((entry) => entry.trim()).filter(Boolean).pop() || `exit ${code}`;
  return `Claude Code text request failed: ${line.slice(0, 300)}`;
}

async function generate({ prompt, requestId, timeoutMs } = {}, deps = {}) {
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 1500000) throw new Error('Invalid pipeline text request.');
  const binary = deps.findBinary ? deps.findBinary('claude') : findBinary('claude');
  if (!binary) throw new Error('Claude Code is not installed. Open Settings → Local agents.');
  const spawn = deps.spawn || nodeSpawn;
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'avpe-claude-text-'));
  try {
    return await new Promise((resolve, reject) => {
      const env = { ...process.env, PATH: pathWithExtras() };
      delete env.ELECTRON_RUN_AS_NODE;
      delete env.CLAUDECODE;
      const child = spawn(binary, buildArgs(), { cwd, env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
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
        if (!output.trim()) return reject(new Error('Claude Code returned an empty response.'));
        return resolve({ text: output.trim() });
      });
      child.stdin.on('error', () => {});
      child.stdin.end(prompt);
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

module.exports = { generate, cancel, buildArgs, describeFailure };
