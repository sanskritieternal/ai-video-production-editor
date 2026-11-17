import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeDataUrl } from './dataUrl.ts';
import { saveProjectToFolder } from './projectService.ts';

test('decodeDataUrl decodes base64 media without fetch', () => {
  const result = decodeDataUrl('data:image/jpeg;base64,AQIDBA==');
  assert.equal(result.mime, 'image/jpeg');
  assert.deepEqual([...new Uint8Array(result.buffer)], [1, 2, 3, 4]);
});

test('decodeDataUrl decodes percent-encoded media without fetch', () => {
  const result = decodeDataUrl('data:text/plain;charset=utf-8,hello%20world');
  assert.equal(result.mime, 'text/plain');
  assert.equal(new TextDecoder().decode(result.buffer), 'hello world');
});

test('saveProjectToFolder never writes a shot\'s raw imageVersions (only the converted paths) to project.json', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  let savedProject: any = null;
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      electron: {
        project: {
          saveProject: async ({ project }: { project: any }) => { savedProject = project; return { ok: true }; },
        },
      },
    },
  });
  try {
    await saveProjectToFolder('/tmp/project', {
      storyBible: { logline: '', characters: [], plotBeats: '', script: '', productionGuidelines: '' } as any,
      references: [],
      avatars: [],
      mediaItems: [],
      timelineClips: [],
      timelineTracks: [],
      waveformCache: {},
      projectHub: {
        shotPrompts: [{
          shot: 1,
          prompt: 'p',
          description: 'd',
          characters: [],
          environment: null,
          // A still-in-memory generated frame, not yet persisted to a file path - this is
          // exactly the shape a shot has mid-batch, before the next full save converts it.
          imageVersions: ['data:image/jpeg;base64,' + 'A'.repeat(1_200_000)],
        } as any],
      },
    } as any, 'Test project');
  } finally {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else delete (globalThis as { window?: unknown }).window;
  }
  const shot = savedProject.projectHub.shotPrompts[0];
  assert.equal('imageVersions' in shot, false, 'the raw data: URL array must not be written to disk');
  assert.ok(Array.isArray(shot.imageVersionPaths) && shot.imageVersionPaths.length === 1);
  assert.equal(shot.imagePath, shot.imageVersionPaths[0]);
});
