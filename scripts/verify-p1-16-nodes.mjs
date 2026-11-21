#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const read = (file) => readFileSync(resolve(file), 'utf8');
const checks = [
  ['routing semantics', 'src/services/nodeRunPolicy.ts', ['Local only', 'Mixed routing', 'Provider allowed', 'orchestration and local processors remain in this app']],
  ['review approval', 'src/services/nodeRunPolicy.ts', ['Review before run', 'second explicit approval', 'nodeReviewGateAction']],
  ['sampler truth', 'src/workspaces/NodeWorkspace.tsx', ['Pass-through connector', 'Model controlled', 'not submitted to a provider']],
  ['route preflight', 'src/workspaces/NodeWorkspace.tsx', ['Provider-backed nodes check their own setup before submission', 'Missing setup fails only that route']],
  ['capability contract', 'src/workspaces/NodeWorkspace.tsx', ['Execution contract', 'describeModelAvailabilityRequirement', 'describeModelStatus']],
  ['saved graph policy', 'src/types.ts', ['executionMode?', 'safetyMode?']],
];
const failures=[];
for(const [name,file,patterns] of checks){const source=read(file);for(const pattern of patterns)if(!source.includes(pattern))failures.push(`${name}: ${file} missing ${pattern}`);}
console.log(`P1-16 Nodes truth audit: ${checks.length} areas, ${checks.reduce((n,c)=>n+c[2].length,0)} assertions, ${failures.length} failures.`);
if(failures.length){failures.forEach(f=>console.error(f));process.exitCode=1;}
