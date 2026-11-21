#!/usr/bin/env node
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import recovery from '../electron/project-file-recovery.js';

const sourceProject = resolve(process.env.P2_20_PROJECT || 'F:/ai-video-production-editor-qa/pipeline-audit-2026-11-06');
const outputDir = resolve('docs/ui-audit/results/p2-20-performance');
const repetitions = Math.max(1, Math.min(10, Number(process.env.P2_20_REPETITIONS || 3)));
const raw = readFileSync(join(sourceProject, 'project.json'), 'utf8');
const project = JSON.parse(raw);
const root = mkdtempSync(join(tmpdir(), 'avpe-p2-20-io-'));
mkdirSync(outputDir, { recursive: true });
const rounds = [];
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] || 0;

try {
  for (let index = 0; index < repetitions; index += 1) {
    const folder = join(root, `round-${index}`);
    mkdirSync(folder, { recursive: true });
    cpSync(join(sourceProject, 'project.json'), join(folder, 'project.json'));
    cpSync(join(sourceProject, 'project.json'), join(folder, 'project.backup.json'));

    const stringifyAt = performance.now();
    const payload = JSON.stringify(project, null, 2);
    const stringifyMs = performance.now() - stringifyAt;
    const parseAt = performance.now();
    JSON.parse(payload);
    const parseMs = performance.now() - parseAt;
    const atomicAt = performance.now();
    await recovery.writeProjectJsonAtomic(folder, project);
    const atomicWriteMs = performance.now() - atomicAt;
    const recoveryReadAt = performance.now();
    await recovery.loadProjectJsonWithRecovery(folder);
    const recoveryReadMs = performance.now() - recoveryReadAt;
    rounds.push({ index, bytes: Buffer.byteLength(payload), stringifyMs, parseMs, atomicWriteMs, recoveryReadMs });
  }

  const metrics = ['stringifyMs', 'parseMs', 'atomicWriteMs', 'recoveryReadMs'];
  const summary = Object.fromEntries(metrics.map((metric) => [metric, {
    median: Math.round(median(rounds.map((round) => round[metric]))),
    min: Math.round(Math.min(...rounds.map((round) => round[metric]))),
    max: Math.round(Math.max(...rounds.map((round) => round[metric]))),
  }]));
  const report = { generatedAt: new Date().toISOString(), sourceProject, repetitions, summary, rounds };
  writeFileSync(resolve(outputDir, 'project-io-trace.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(summary, null, 2));
} finally {
  rmSync(root, { recursive: true, force: true });
}

