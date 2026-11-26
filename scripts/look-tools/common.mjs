// Shared helpers for the look tools: talk to the running editor through its local tool API, and small utilities.
// The editor's bearer token is read from its connection file and is never printed or written anywhere.
import { readFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** `--name value` and `--flag` arguments of the command line. */
export const parseArgs = (argv = process.argv.slice(2)) => {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith('--')) continue;
    const key = argv[i].slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) out[key] = true;
    else { out[key] = next; i += 1; }
  }
  return out;
};

export const readConnection = () => {
  const file = process.env.STUDIO_CONNECT_FILE || join(homedir(), '.ai-video-production-editor', 'studio-connect.json');
  const connection = JSON.parse(readFileSync(file, 'utf8'));
  const apiUrl = String(connection.apiUrl || '').replace(/\/$/, '');
  if (!apiUrl || !connection.token) throw new Error(`The connection file ${file} has no apiUrl or token. Start (or restart) the editor so it writes a fresh one.`);
  return { apiUrl, token: connection.token };
};

/** One editor tool call (for example `project_get_overview`). Returns the parsed JSON answer. */
export const callTool = async (tool, body = {}, timeoutMs = 700000) => {
  const { apiUrl, token } = readConnection();
  const response = await fetch(`${apiUrl}/tools/${tool}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  return response.json();
};

export const makeLogger = (file) => {
  if (file) mkdirSync(dirname(file), { recursive: true });
  return (line) => {
    const text = `${new Date().toISOString()} ${line}`;
    console.log(text);
    if (file) appendFileSync(file, `${text}\n`);
  };
};

const forward = (path) => resolve(path).split('\\').join('/');

/**
 * Makes sure the scratch project (a folder you name) is the open project, so paid calls never land in somebody's real project.
 * Opens it if it exists, creates it otherwise. Waits while the editor is closed or starting. Returns false after about an hour.
 */
export const ensureScratchProject = async (folder, name, log = () => undefined) => {
  const wanted = forward(folder);
  for (let tries = 0; tries < 360; tries += 1) {
    try {
      const overview = await callTool('project_get_overview', {}, 60000);
      const open = String(overview?.result?.project?.path || '').split('\\').join('/');
      if (open && open.toLowerCase() === wanted.toLowerCase()) return true;
      log(`open project is "${overview?.result?.project?.name}", switching to the scratch project`);
      if (existsSync(join(folder, 'project.json'))) await callTool('project_open', { folderPath: wanted }, 120000);
      else {
        await callTool('project_new', { name, folderPath: wanted }, 120000);
        await callTool('project_update_story', { title: name, logline: 'A young woman and her small dog cross a market square.', selectedStyle: '' });
      }
      await sleep(3000);
    } catch (error) {
      if (tries % 6 === 0) log(`waiting for the editor (${error.message})`);
      await sleep(10000);
    }
  }
  return false;
};
