// Vite dev-server plugin behind the Guide's Run button (development builds only; apply: 'serve' keeps it out of every build).
//   GET  /__guide-sync   asks whether the generated guide files are current (writes nothing)
//   POST /__guide-sync   runs the sync (needs the x-guide-sync header, so a web page on another site cannot start it)
// See docs/GUIDE_SYNC.md.
import fs from 'node:fs';
import path from 'node:path';
import { runSync } from './docs-gen/sync.mjs';

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

export function handleGuideSync({ method, headers, remoteAddress }, root) {
  if (!LOOPBACK.has(remoteAddress || '')) return { code: 403, body: { status: 'failed', error: 'only this computer can run the guide sync' } };
  if (method !== 'GET' && method !== 'POST') return { code: 405, body: { status: 'failed', error: 'use GET or POST' } };
  if (method === 'POST' && headers['x-guide-sync'] !== '1') return { code: 403, body: { status: 'failed', error: 'missing x-guide-sync header' } };
  let version = '';
  try { version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version ?? ''; } catch { /* the history just records no version */ }
  const result = runSync({ repo: root, mode: method === 'GET' ? 'check' : 'write', trigger: 'dev-button', version });
  return { code: 200, body: { status: result.status, files: result.files.length, counts: result.counts, error: result.error } };
}

export function guideSyncDev(root) {
  return {
    name: 'guide-sync-dev',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__guide-sync', (req, res) => {
        const { code, body } = handleGuideSync({ method: req.method, headers: req.headers, remoteAddress: req.socket.remoteAddress }, root);
        res.statusCode = code;
        res.setHeader('content-type', 'application/json');
        res.setHeader('cache-control', 'no-store');
        res.end(JSON.stringify(body));
      });
    },
  };
}
