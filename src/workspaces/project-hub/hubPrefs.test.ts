// hubPrefs.ts imports modules that node cannot load on their own, so the source is read as text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8').replace(/\r\n/g, '\n');
const source = read('./hubPrefs.ts');

test('a Storyboard frame is rendered at most twice by the self-refine loop; Filming keeps three (APP-926)', () => {
  assert.match(source, /export const STORYBOARD_CONTINUITY_AUTO_REFINE_MAX_ATTEMPTS = 2;/);
  assert.match(source, /export const FILMING_CONTINUITY_AUTO_REFINE_MAX_ATTEMPTS = 3;/);
});

test('the Storyboard, Concept and Filming batches use the shared "generations at the same time" setting', () => {
  const hub = read('../ProjectHubWorkspace.tsx');
  assert.doesNotMatch(source, /STORYBOARD_BATCH_PARALLEL/);
  assert.match(hub, /const \[pictureLanes\] = useGenerationLanes\('image'\);/);
  assert.match(hub, /const \[clipLanes\] = useGenerationLanes\('video'\);/);
  assert.match(hub, /parallel: referenceImageModel === 'midjourney' \? getMidjourneyConcurrency\(\) : pictureLanes,/);
  assert.match(hub, /page: 'concept'.*parallel: pictureLanes, sharedLanes: true/);
  assert.match(hub, /page: 'filming'.*parallel: clipLanes, sharedLanes: true/);
});

test('a Filming batch keeps the failure message with its own clip and shows no page error for a try it repeats (APP-955)', () => {
  const hub = read('../ProjectHubWorkspace.tsx');
  const video = read('./useShotVideoGeneration.ts');
  assert.match(hub, /handleGenerateShotVideo\(Number\(id\), { errorSink: sink }\)/);
  assert.match(hub, /error: sink.message \|\| lastErrorRef.current/);
  assert.match(hub, /onItemRetry: \(\) => { setError\(null\); }/);
  assert.match(video, /else if \(!options\?.errorSink\) {\n\s*setError\(\`Failed to film Shot/);
});

test('the batches share one pool of places sized by the At the same time number (APP-956)', () => {
  const hook = read('../../hooks/useBatchRun.ts');
  const images = read('./useShotImageGeneration.ts');
  assert.match(hook, /slots: current.sharedLanes \? generationSlotsFor\(current.kind\) : undefined/);
  assert.match(images, /pictureSlots.acquire\(slotOwner\)/);
  assert.match(images, /pictureSlots.cancel\(slotOwner\)/);
});
