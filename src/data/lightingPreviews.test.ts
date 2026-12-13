import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// APP-802: every lighting option needs its own example picture. The data file
// imports pictures (which node cannot load), so read its source instead.
const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(resolve(here, 'lightingData.ts'), 'utf8');

/** Options that deliberately share a picture: the ids, with the reason. */
const ALLOWED_SHARED_PREVIEWS: Array<{ ids: string[]; reason: string }> = [];

function activePreviews(): Array<{ id: string; file: string }> {
  const imports = new Map<string, string>();
  for (const m of source.matchAll(/^import (\w+) from '(\.\.\/assets\/[^']+)';/gm)) {
    imports.set(m[1], resolve(here, m[2]));
  }
  const out: Array<{ id: string; file: string }> = [];
  for (const m of source.matchAll(/id: '([\w-]+)',[\s\S]*?image: (\w+),/g)) {
    const file = imports.get(m[2]);
    assert.ok(file, `lighting option ${m[1]} uses an unknown picture ${m[2]}`);
    out.push({ id: m[1], file });
  }
  return out;
}

test('every lighting option has a picture file', () => {
  const previews = activePreviews();
  assert.ok(previews.length >= 35, String(previews.length));
  for (const p of previews) assert.ok(readFileSync(p.file).length > 0, p.id);
});

test('no two active lighting options share one preview picture unless allowed', () => {
  const byHash = new Map<string, string[]>();
  for (const p of activePreviews()) {
    const hash = createHash('sha256').update(readFileSync(p.file)).digest('hex');
    byHash.set(hash, [...(byHash.get(hash) ?? []), p.id]);
  }
  for (const ids of byHash.values()) {
    if (ids.length < 2) continue;
    const allowed = ALLOWED_SHARED_PREVIEWS.some((a) => ids.every((id) => a.ids.includes(id)) && a.reason.length > 10);
    assert.ok(allowed, `these lighting options show the same picture: ${ids.join(', ')}`);
  }
});

test('the shared-picture allowlist only names real options', () => {
  const ids = new Set(activePreviews().map((p) => p.id));
  for (const a of ALLOWED_SHARED_PREVIEWS) for (const id of a.ids) assert.ok(ids.has(id), id);
});
