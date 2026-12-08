'use strict';

// Safety rules for the local coding agents (audit F-010): where an agent may work (approved folders),
// and a log of every permission decision. No Electron imports, so the rules can be unit-tested.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { rotateIfLarge, MAX_LOG_BYTES } = require('./diagnostics-log');

const isWindows = () => process.platform === 'win32';
const comparable = (p) => (isWindows() ? p.toLowerCase() : p);

/** Absolute, normalised, real path where it exists (so a link inside a project cannot lead out of it). */
const canonical = (target, realpath = fs.realpathSync) => {
  const resolved = path.resolve(String(target || ''));
  try { return realpath(resolved); } catch { return resolved; }
};

const isInside = (target, root) => {
  const t = comparable(target);
  const r = comparable(root);
  if (t === r) return true;
  const rel = path.relative(r, t);
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
};

/** Is `cwd` one of the approved roots or inside one? */
const checkCwd = (cwd, roots, { realpath } = {}) => {
  if (!cwd || typeof cwd !== 'string' || !path.isAbsolute(cwd)) {
    return { ok: false, reason: 'The working folder must be a full folder path.' };
  }
  const target = canonical(cwd, realpath);
  const approved = (roots || []).filter(Boolean).map((root) => canonical(root, realpath));
  if (approved.some((root) => isInside(target, root))) return { ok: true, cwd: target };
  return {
    ok: false,
    reason: `The agent was not started in "${cwd}" because it is not inside an approved folder. Approved: ${approved.length ? approved.join('; ') : 'none (open a project, or add a folder under Settings, Agents)'}. Add the folder under Settings, Agents, Approved folders if you want agents to work there.`,
  };
};

/**
 * Is this file path (it may not exist yet, for a write) inside an approved root? The nearest folder that
 * exists is resolved to its real path first, so ".." and links cannot lead out.
 */
const checkFilePath = (filePath, roots, { realpath = fs.realpathSync } = {}) => {
  if (!filePath || typeof filePath !== 'string' || !path.isAbsolute(filePath)) {
    return { ok: false, reason: 'The file path must be a full path.' };
  }
  const resolved = path.resolve(filePath);
  let existing = resolved;
  const tail = [];
  for (;;) {
    try { existing = realpath(existing); break; } catch {
      const parent = path.dirname(existing);
      if (parent === existing) break;
      tail.unshift(path.basename(existing));
      existing = parent;
    }
  }
  const real = path.join(existing, ...tail);
  const approved = (roots || []).filter(Boolean).map((root) => canonical(root, realpath));
  if (approved.some((root) => isInside(real, root))) return { ok: true, path: real };
  return {
    ok: false,
    reason: `The editor did not let the agent use "${filePath}" because it is outside the approved folders (${approved.length ? approved.join('; ') : 'none'}). Work inside the project folder, or ask the user to add the folder under Settings, Agents, Approved folders.`,
  };
};

/** Folders too broad to approve: a drive root or the user's whole home folder. */
const tooBroadReason = (folder, home = os.homedir()) => {
  const target = canonical(folder);
  if (path.parse(target).root === target) return 'A whole drive cannot be approved. Choose a project or work folder.';
  if (comparable(target) === comparable(canonical(home))) return 'The whole home folder cannot be approved. Choose a project or work folder.';
  return null;
};

const readJson = (filePath, fallback) => {
  try { return JSON.parse(fs.readFileSync(filePath, 'utf8')); } catch { return fallback; }
};

/** The folders the user added by hand, kept in a small JSON file. */
const createRootsStore = ({ filePath, home } = {}) => {
  const load = () => {
    const data = readJson(filePath, {});
    return Array.isArray(data.roots) ? data.roots.filter((r) => typeof r === 'string') : [];
  };
  const save = (roots) => {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify({ roots }, null, 2), 'utf8');
  };
  return {
    list: load,
    add: (folder) => {
      if (typeof folder !== 'string' || !path.isAbsolute(folder)) return { ok: false, error: 'Choose a full folder path.' };
      let stat;
      try { stat = fs.statSync(folder); } catch { return { ok: false, error: 'That folder does not exist.' }; }
      if (!stat.isDirectory()) return { ok: false, error: 'That is not a folder.' };
      const broad = tooBroadReason(folder, home);
      if (broad) return { ok: false, error: broad };
      const target = canonical(folder);
      const roots = load();
      if (!roots.some((r) => comparable(r) === comparable(target))) save([...roots, target]);
      return { ok: true, roots: load() };
    },
    remove: (folder) => {
      const target = comparable(canonical(folder));
      save(load().filter((r) => comparable(canonical(r)) !== target));
      return { ok: true, roots: load() };
    },
  };
};

const clip = (value, max = 200) => {
  const text = String(value == null ? '' : value).replace(/[\r\n\t]+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

/**
 * Activity log: one JSON object per line. Above maxBytes the old log is kept once as <name>.1
 * (the same rule as the diagnostics log). Only short labels are written, never the content of a tool call.
 */
const createActivityLog = ({ filePath, maxBytes = MAX_LOG_BYTES, now = () => new Date() } = {}) => {
  const append = (entry) => {
    const line = {
      time: now().toISOString(),
      agent: clip(entry.agent, 40),
      contextId: clip(entry.contextId, 80),
      event: clip(entry.event, 40),
      policy: entry.policy ? clip(entry.policy, 10) : undefined,
      decision: entry.decision ? clip(entry.decision, 40) : undefined,
      tool: entry.tool ? clip(entry.tool) : undefined,
      toolKind: entry.toolKind ? clip(entry.toolKind, 40) : undefined,
      option: entry.option ? clip(entry.option, 60) : undefined,
      cwd: entry.cwd ? clip(entry.cwd, 300) : undefined,
      detail: entry.detail ? clip(entry.detail, 300) : undefined,
    };
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      rotateIfLarge(filePath, maxBytes);
      fs.appendFileSync(filePath, `${JSON.stringify(line)}\n`, 'utf8');
      return true;
    } catch {
      return false;
    }
  };
  /** Newest last. */
  const read = (limit = 200) => {
    let text = '';
    try { text = fs.readFileSync(filePath, 'utf8'); } catch { return []; }
    const entries = [];
    for (const line of text.split('\n')) {
      if (!line.trim()) continue;
      try { entries.push(JSON.parse(line)); } catch { /* a cut-off last line */ }
    }
    return entries.slice(-Math.max(1, limit));
  };
  const readText = () => {
    try { return fs.readFileSync(filePath, 'utf8'); } catch { return ''; }
  };
  return { append, read, readText, filePath };
};

module.exports = { checkFilePath, checkCwd, isInside, canonical, tooBroadReason, createRootsStore, createActivityLog };
