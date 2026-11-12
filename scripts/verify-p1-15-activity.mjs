#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const read = (path) => readFileSync(resolve(process.cwd(), path), 'utf8');
const checks = [
  ['task lifecycle', 'src/services/taskCenter.ts', ['interrupted', 'cancelTask', 'setTaskCenterContext', 'studio_task_center_v2']],
  ['activity actions', 'src/components/ActivityCenter.tsx', ['Open source', 'Retry', 'aria-valuenow', 'cancelTask']],
  ['project batches', 'src/workspaces/ProjectHubWorkspace.tsx', ['project.filming', 'project.storyboard', 'Stop batch']],
  ['local downloads', 'src/workspaces/LocalAiWorkspace.tsx', ['local-ai:ollama:', 'local-ai:model:', 'Cancel download', 'startTask']],
  ['custom video', 'src/services/customVideoAdapter.ts', ['trackTask']],
  ['xAI video', 'src/services/xaiService.ts', ['trackTask']],
  ['local generation', 'src/services/localModelService.ts', ['trackTask']],
  ['Gemini images', 'src/services/geminiService.ts', ['Reference-guided image', 'Gemini 3 Pro Image', 'Imagen 4']],
  ['speech', 'src/services/elevenLabsService.ts', ['trackTask']],
  ['music', 'src/services/sonautoService.ts', ['trackTask']],
  ['soundtrack and SFX', 'src/services/soniloService.ts', ['trackTask']],
  ['analysis', 'src/services/autoCutService.ts', ['trackTask']],
  ['world polling', 'src/services/worldLabsService.ts', ['startTask']],
];
const failures = [];
for (const [label, file, patterns] of checks) {
  const source = read(file);
  for (const pattern of patterns) if (!source.includes(pattern)) failures.push(`${label}: ${file} missing ${pattern}`);
}
const report = { checks: checks.length, assertions: checks.reduce((sum, item) => sum + item[2].length, 0), failures };
console.log(`P1-15 Activity inventory: ${report.checks} producers, ${report.assertions} assertions, ${failures.length} failures.`);
if (failures.length) { failures.forEach((failure) => console.error(failure)); process.exitCode = 1; }
