#!/usr/bin/env node
// A VITE_ variable is written into the built page, so a key set that way ships inside every installer (audit F-014).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SECRET = /^VITE_.*(KEY|TOKEN|SECRET|PASSWORD)/;
/** Meant to be public. */
const PUBLIC = new Set(['VITE_SUPABASE_ANON_KEY']);

export const findInlinedSecrets = (environment, files = []) => {
  const found = new Set();
  const consider = (name, value) => { if (SECRET.test(name) && !PUBLIC.has(name) && String(value ?? '').trim() && !/^<.*>$/.test(String(value).trim())) found.add(name); };
  for (const [name, value] of Object.entries(environment)) consider(name, value);
  for (const text of files) {
    for (const line of text.split(/\r?\n/)) {
      const match = /^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*["']?([^"'#]*)/.exec(line);
      if (match) consider(match[1], match[2]);
    }
  }
  return [...found].sort();
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = ['.env', '.env.local', '.env.production', '.env.production.local'].filter((name) => fs.existsSync(name)).map((name) => fs.readFileSync(name, 'utf8'));
  const found = findInlinedSecrets(process.env, files);
  if (found.length) {
    console.error(`These variables would be written into the app and shipped to everyone: ${found.join(', ')}. Remove them (keys belong in Settings), then build again.`);
    process.exit(1);
  }
  console.log('Release environment check passed.');
}
