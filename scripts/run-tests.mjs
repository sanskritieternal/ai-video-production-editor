#!/usr/bin/env node
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const testFiles = [];

const walk = (dir, predicate) => {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      walk(fullPath, predicate);
      continue;
    }
    if (stats.isFile() && predicate(entry, fullPath)) {
      testFiles.push(relative(root, fullPath));
    }
  }
};

walk(join(root, 'src'), (entry) => entry.endsWith('.test.ts') || entry.endsWith('.test.tsx'));
walk(join(root, 'electron'), (entry) => entry.endsWith('.test.js'));
walk(join(root, 'scripts'), (entry) => entry.endsWith('.test.mjs'));

testFiles.sort();

if (testFiles.length === 0) {
  console.error('No test files found.');
  process.exit(1);
}

// --experimental-transform-types lets a test load a module that uses an enum or a constructor parameter property (src/types.ts has enums).
// Several integration suites create local HTTP servers and FFmpeg processes.
// Running every file concurrently can starve the proxy worker on Windows and
// produce an 8-second file-level timeout even though the suite passes alone.
const result = spawnSync(process.execPath, ['--experimental-transform-types', '--test', '--test-concurrency=1', ...testFiles], {
  cwd: root,
  stdio: 'inherit',
});

process.exit(result.status ?? 1);
