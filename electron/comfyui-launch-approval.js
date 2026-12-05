const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

/**
 * ComfyUI is started from a command line that can come from the user's settings, a project file someone sent them,
 * or an agent (image_gen_set over MCP). Without a shell it cannot chain commands, but it can still run any program.
 * So the exact command line (program, arguments, folder) is shown in a native dialog the first time, and only a line the
 * user allowed is ever run again. Changing any part of it asks again.
 */

const MAX_ARGS = 64;
const MAX_PART = 2000;
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/;

const normalizeLaunch = (input) => {
  const launch = input && typeof input === 'object' ? input : {};
  return {
    command: typeof launch.command === 'string' ? launch.command.trim() : '',
    args: Array.isArray(launch.args) ? launch.args.map((arg) => String(arg)) : [],
    cwd: typeof launch.cwd === 'string' ? launch.cwd.trim() : '',
  };
};

/** Returns a message when the launch can never be allowed, or null. */
const validateLaunch = (input) => {
  const { command, args, cwd } = normalizeLaunch(input);
  if (!command) return 'Missing ComfyUI command.';
  if (args.length > MAX_ARGS) return `Too many arguments (more than ${MAX_ARGS}).`;
  for (const part of [command, cwd, ...args]) {
    if (part.length > MAX_PART) return 'A part of the command line is too long.';
    if (CONTROL.test(part)) return 'The command line contains control characters.';
  }
  return null;
};

const launchKey = (input) => {
  const { command, args, cwd } = normalizeLaunch(input);
  return crypto.createHash('sha256').update(JSON.stringify([command, args, cwd])).digest('hex');
};

const quote = (part) => (/[\s"']/.test(part) ? JSON.stringify(part) : part);

/** The full command line as the user should read it before allowing it. */
const describeLaunch = (input) => {
  const { command, args, cwd } = normalizeLaunch(input);
  return [`Program: ${quote(command)}`, `Arguments: ${args.length ? args.map(quote).join(' ') : '(none)'}`, `Folder: ${cwd || '(the editor\'s own folder)'}`].join('\n');
};

const createApprovalStore = (filePath) => {
  let approved = new Set();
  try {
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (Array.isArray(data.approved)) approved = new Set(data.approved.filter((key) => typeof key === 'string'));
  } catch {
    // No file yet, or unreadable: nothing is approved.
  }
  return {
    isApproved: (launch) => approved.has(launchKey(launch)),
    approve: (launch) => {
      approved.add(launchKey(launch));
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify({ approved: [...approved] }, null, 2), { mode: 0o600 });
    },
    forgetAll: () => {
      approved = new Set();
      try { fs.rmSync(filePath, { force: true }); } catch { /* nothing to remove */ }
    },
  };
};

module.exports = { normalizeLaunch, validateLaunch, launchKey, describeLaunch, createApprovalStore };
