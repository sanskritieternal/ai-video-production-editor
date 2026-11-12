#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const files={types:readFileSync('src/types.ts','utf8'),queue:readFileSync('src/services/nodeJobQueue.ts','utf8'),workspace:readFileSync('src/workspaces/NodeWorkspace.tsx','utf8'),finishing:readFileSync('electron/nodes-finishing.js','utf8'),main:readFileSync('electron/main.js','utf8'),preload:readFileSync('electron/preload.js','utf8')};
const areas=[
 ['durable schema',[[files.types,"NodeJobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled' | 'interrupted'"],[files.types,'jobs?: NodeJobRecord[]']]],
 ['restart safety',[[files.queue,'recoverInterruptedNodeJobs'],[files.queue,'Nothing was automatically resubmitted']]],
 ['project integration',[[files.workspace,'jobs,'],[files.workspace,'recoverInterruptedNodeJobs(normalizeNodeJobs(nodeGraph?.jobs))'],[files.workspace,'data-testid="node-job-queue"']]],
 ['safe controls',[[files.workspace,'Stop after step'],[files.workspace,'Prepare retry'],[files.workspace,'earlier graph revision'],[files.workspace,'Open output']]],
 ['native finishing',[[files.finishing,'Native finishing requires 2–100 saved video sources'],[files.finishing,'Remote URLs must be saved into the project'],[files.finishing,'anullsrc=channel_layout=stereo'],[files.finishing,"'-f', 'concat'"],[files.finishing,'cancelNodeFinish']]],
 ['electron boundary',[[files.main,"ipcMain.handle('nodes:finishVideos'"],[files.main,"ipcMain.handle('nodes:cancelFinish'"],[files.preload,'finishVideos:'],[files.preload,'onFinishProgress:']]],
 ['explicit limits',[[files.workspace,'Native finish frame'],[files.workspace,'Native finish timing'],[files.workspace,'8-second slots'],[files.workspace,'Remote-only URLs are rejected']]],
];
const failures=[];let assertions=0;for(const [area,checks] of areas)for(const [source,needle] of checks){assertions++;if(!source.includes(needle))failures.push(`${area}: missing ${needle}`);}console.log(`P1-17 Nodes audit: ${areas.length} areas, ${assertions} assertions, ${failures.length} failures.`);for(const failure of failures)console.error(failure);if(failures.length)process.exitCode=1;
