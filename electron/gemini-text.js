// Bounded text completion through the Gemini CLI's own login or key, in headless mode.
// No project folder, no editor tools and no login file is read: the CLI runs in an empty temp folder in
// read-only "plan" approval mode, the request goes in on stdin, and the answer is read from stdout.

const { spawn: nodeSpawn } = require('child_process');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { findBinary, pathWithExtras } = require('./agent-binary');
const { resolveGeminiLaunch, describeGeminiFailure } = require('./agent-gemini');

const active = new Map();
const INSTRUCTION = 'You are a text completion engine for a film production editor. Return only the requested result. Do not run tools or inspect files.';

/** The arguments after the entry script (the launch's own --acp is dropped). */
const buildArgs = () => ['-p', INSTRUCTION, '--output-format', 'text', '--approval-mode', 'plan', '--skip-trust'];

const launchFor = (deps = {}) => {
  const launch = (deps.resolveLaunch || (() => resolveGeminiLaunch({ dirs: pathWithExtras().split(path.delimiter), findExecutable: findBinary })))();
  if (!launch) return null;
  return { command: launch.command, args: [...launch.args.filter((arg) => arg !== '--acp'), ...buildArgs()], electronAsNode: launch.electronAsNode };
};

async function generate({ prompt, requestId, timeoutMs } = {}, deps = {}) {
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 1500000) throw new Error('Invalid pipeline text request.');
  const launch = launchFor(deps);
  if (!launch) throw new Error('Gemini CLI is not installed. Open Settings → Local agents.');
  const spawn = deps.spawn || nodeSpawn;
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'avpe-gemini-text-'));
  try {
    return await new Promise((resolve, reject) => {
      const env = { ...process.env, PATH: pathWithExtras() };
      if (launch.electronAsNode) env.ELECTRON_RUN_AS_NODE = '1'; else delete env.ELECTRON_RUN_AS_NODE;
      const child = spawn(launch.command, launch.args, { cwd, env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
      const id = typeof requestId === 'string' && requestId ? requestId : `gemini-text-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      active.set(id, child);
      let output = '';
      let errors = '';
      let overflow = false;
      const limit = Math.min(600000, Math.max(1000, Number(timeoutMs) || 600000));
      const timer = setTimeout(() => { child.kill(); reject(new Error(`Gemini CLI text request timed out after ${Math.round(limit / 1000)} seconds.`)); }, limit);
      child.stdout.on('data', (chunk) => { output += chunk.toString(); if (output.length > 8000000) { overflow = true; child.kill(); } });
      child.stderr.on('data', (chunk) => { errors = (errors + chunk.toString()).slice(-4000); });
      child.on('error', (error) => { clearTimeout(timer); active.delete(id); reject(error); });
      child.on('close', (code) => {
        clearTimeout(timer);
        active.delete(id);
        if (overflow) return reject(new Error('Gemini CLI response exceeded the text limit.'));
        if (child.__pipelineCancelled) return reject(new Error('Pipeline text request cancelled.'));
        if (code !== 0) return reject(new Error(describeGeminiFailure(errors || output, code)));
        if (!output.trim()) return reject(new Error('Gemini CLI returned an empty response.'));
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

module.exports = { generate, cancel, buildArgs, launchFor };
