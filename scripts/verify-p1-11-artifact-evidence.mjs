#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const qaRoot = process.env.P1_11_QA_PROJECT || 'F:/ai-video-production-editor-qa/pipeline-audit-2026-11-06';
const ffmpeg = resolve(process.cwd(), 'node_modules/ffmpeg-static/ffmpeg.exe');
const outputDir = resolve(process.cwd(), 'docs/ui-audit/results/p1-11-provider-output');
mkdirSync(outputDir, { recursive: true });
const artifacts = [
  { id: 'marketing-image', path: resolve(qaRoot, 'exports/marketing-thumbnail-retest.jpg'), kind: 'image', projectReference: false },
  { id: 'storyboard-image', path: resolve(qaRoot, 'media/images/storyboards/shot_02_image_v2.jpg'), kind: 'image', projectReference: true },
  { id: 'storyboard-video', path: resolve(qaRoot, 'media/videos/storyboards/shot_12_video.mp4'), kind: 'video', projectReference: true },
];
const projectPath = resolve(qaRoot, 'project.json');
const projectText = existsSync(projectPath) ? readFileSync(projectPath, 'utf8') : '';
const results = artifacts.map((artifact) => {
  const failures = [];
  if (!existsSync(artifact.path)) return { ...artifact, failures: ['Artifact is missing.'] };
  const bytes = readFileSync(artifact.path);
  if (!bytes.length) failures.push('Artifact is empty.');
  const decode = spawnSync(ffmpeg, ['-v', 'error', '-i', artifact.path, '-f', 'null', 'NUL'], { encoding: 'utf8' });
  if (decode.status !== 0) failures.push(`Artifact decode failed: ${(decode.stderr || decode.stdout || '').trim()}`);
  const relative = artifact.path.replaceAll('\\', '/').replace(`${qaRoot.replaceAll('\\', '/')}/`, '');
  if (artifact.projectReference && !projectText.includes(relative)) failures.push('Saved project does not reference the artifact.');
  return {
    ...artifact,
    relative,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex').toUpperCase(),
    decoded: decode.status === 0,
    projectReferenced: artifact.projectReference ? projectText.includes(relative) : null,
    failures,
  };
});
const failedChecks = results.filter((entry) => entry.failures.length).length;
const report = { generatedAt: new Date().toISOString(), qaRoot, projectPath, summary: { checks: results.length, failedChecks }, results };
writeFileSync(resolve(outputDir, 'artifact-evidence.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`P1-11 artifact evidence: ${results.length} checks, ${failedChecks} failures`);
if (failedChecks) process.exitCode = 1;
