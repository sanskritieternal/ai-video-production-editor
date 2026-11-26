import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeDataUrl } from './dataUrl.ts';
import { loadProjectFromFolder, saveProjectToFolder, toFileUrl } from './projectService.ts';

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

test('saveProjectToFolder recognizes an already-saved .jpg shot image as unchanged instead of rewriting it as .png', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const folderPath = '/tmp/project';
  const existingRelativePath = 'media/images/storyboards/shot_01_image_v1.jpg';
  const existingUrl = toFileUrl(folderPath, existingRelativePath);
  let savedProject: any = null;
  let readFileCalled = false;
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      electron: {
        project: {
          saveProject: async ({ project }: { project: any }) => { savedProject = project; return { ok: true }; },
          // An unchanged asset must be recognized by its path/extension alone - if the save
          // code falls back to re-reading it, that's exactly the regression this guards.
          readFile: async () => { readFileCalled = true; throw new Error('should not re-read an unchanged asset'); },
        },
      },
    },
  });
  try {
    await saveProjectToFolder(folderPath, {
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
          // Already saved from a previous run - exactly the shape a real project has on
          // every save after the first.
          imageVersions: [existingUrl],
        } as any],
      },
    } as any, 'Test project');
  } finally {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else delete (globalThis as { window?: unknown }).window;
  }
  assert.equal(readFileCalled, false, 'an unchanged .jpg must not be re-read/rewritten');
  const shot = savedProject.projectHub.shotPrompts[0];
  assert.deepEqual(shot.imageVersionPaths, [existingRelativePath]);
  assert.equal(shot.imagePath, existingRelativePath);
});

test('saveProjectToFolder keeps a context reference\'s real extension instead of defaulting to .png', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalFetch = globalThis.fetch;
  const folderPath = '/tmp/project';
  const sourceUrl = toFileUrl(folderPath, 'media/images/references/dadi_image_v1.jpg');
  let savedProject: any = null;
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      electron: {
        project: {
          saveProject: async ({ project }: { project: any }) => { savedProject = project; return { ok: true }; },
          readFile: async () => new Uint8Array([1, 2, 3]),
        },
      },
    },
  });
  // In the real app, fetch() on a file:// URL for an already-recovered renderer throws and
  // falls back to the main-process readFile above - reproduce that here rather than relying
  // on Node's own fetch() behavior for file: URLs, which is not what production hits.
  (globalThis as any).fetch = async () => { throw new Error('simulated fetch failure'); };
  try {
    await saveProjectToFolder(folderPath, {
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
          contextReferences: [{ id: 'ctx-1', name: 'dadi', tag: 'wardrobe', purpose: 'Match character identity/wardrobe.', imageUrl: sourceUrl }],
        } as any],
      },
    } as any, 'Test project');
  } finally {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else delete (globalThis as { window?: unknown }).window;
    globalThis.fetch = originalFetch;
  }
  const ctx = savedProject.projectHub.shotPrompts[0].contextReferences[0];
  assert.match(ctx.imagePath, /\.jpg$/, `expected a .jpg path, got ${ctx.imagePath}`);
});

test('a character’s locked voice is saved with the project and read back checked', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const profile = {
    engine: 'elevenlabs', voice: 'el_voice_123', rate: 0, pitch: 0, volume: 0, lockedAt: '2026-11-21T10:00:00.000Z',
    clone: { provider: 'elevenlabs', voiceId: 'el_voice_123', sampleCount: 2, sampleSeconds: 24, requiresVerification: false, libraryMatch: false },
    consent: { basis: 'agreed', person: 'Asha Patel', at: '2026-11-21T10:00:00.000Z' },
  };
  let savedProject: any = null;
  const api = {
    saveProject: async ({ project }: { project: any }) => { savedProject = project; return { ok: true }; },
    loadProject: async () => ({ project: savedProject }),
  };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { electron: { project: api } } });
  try {
    await saveProjectToFolder('/tmp/project', {
      storyBible: { logline: '', characters: [], plotBeats: '', script: '', productionGuidelines: '' } as any,
      references: [
        { id: 'c1', type: 'character', name: 'Asha', description: '', prompt: '', imageUrl: null, isGenerating: false, voiceProfile: profile },
        { id: 'c2', type: 'character', name: 'Ravi', description: '', prompt: '', imageUrl: null, isGenerating: false },
      ] as any,
      avatars: [], mediaItems: [], timelineClips: [], timelineTracks: [], waveformCache: {},
    } as any, 'Test project');
    // Saved as it is: the voice, who agreed and where a cloned voice came from travel with the character.
    assert.deepEqual(savedProject.references[0].voiceProfile, profile);
    assert.equal('voiceProfile' in savedProject.references[1], false);
    const loaded = await loadProjectFromFolder('/tmp/project');
    assert.deepEqual(loaded.references[0].voiceProfile, profile);
    assert.equal(loaded.references[1].voiceProfile, undefined);

    // A damaged or hand-edited file cannot break the Voice page: bad profiles are dropped, odd numbers clamped.
    savedProject.references[0].voiceProfile = { engine: 'nonsense', voice: 7 };
    savedProject.references[1].voiceProfile = { engine: 'edge', voice: 'en-US-AriaNeural', rate: 9000, pitch: 'x' };
    const damaged = await loadProjectFromFolder('/tmp/project');
    assert.equal(damaged.references[0].voiceProfile, undefined);
    assert.equal(damaged.references[1].voiceProfile?.rate, 100);
    assert.equal(damaged.references[1].voiceProfile?.pitch, 0);
  } finally {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else delete (globalThis as { window?: unknown }).window;
  }
});

test('a character sheet\'s Look tab pictures are saved as files, not inline in project.json, and read back', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const big = (letter: string) => `data:image/jpeg;base64,${letter.repeat(1_200_000)}`;
  let savedProject: any = null;
  let savedAssets: Array<{ relativePath: string }> = [];
  const api = {
    saveProject: async ({ project, assets }: { project: any; assets: Array<{ relativePath: string }> }) => { savedProject = project; savedAssets = assets; return { ok: true }; },
    loadProject: async () => ({ project: savedProject }),
  };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { electron: { project: api } } });
  try {
    await saveProjectToFolder('/tmp/project', {
      storyBible: { logline: '', characters: [], plotBeats: '', script: '', productionGuidelines: '' } as any,
      references: [{
        id: 'c1', type: 'character', name: 'Mira', description: '', prompt: '', imageUrl: null, isGenerating: false,
        turnaroundUrls: { front: big('A'), back: big('B') },
        expressionSet: [{ id: 'e1', label: 'Happy', url: big('C') }, { id: 'e2', label: 'Sad', url: '' }],
        materialSwatches: [{ id: 's1', label: 'leather', url: big('D') }],
        scaleReferenceUrl: big('E'),
      }] as any,
      avatars: [], mediaItems: [], timelineClips: [], timelineTracks: [], waveformCache: {},
    } as any, 'Test project');

    const record = savedProject.references[0];
    assert.match(record.turnaroundUrls.front, /^media\/images\/references\/sheet\/.+\/turnaround_front\.jpg$/);
    assert.match(record.turnaroundUrls.back, /turnaround_back\.jpg$/);
    assert.equal('side' in record.turnaroundUrls, false);
    assert.match(record.expressionSet[0].url, /expression_e1\.jpg$/);
    assert.equal(record.expressionSet[0].label, 'Happy');
    assert.equal(record.expressionSet[1].url, '', 'an expression with no picture stays empty');
    assert.match(record.materialSwatches[0].url, /swatch_s1\.jpg$/);
    assert.match(record.scaleReferenceUrl, /scale_reference\.jpg$/);
    assert.ok(JSON.stringify(savedProject).length < 20_000, 'no picture is left inline in project.json');
    for (const path of [record.turnaroundUrls.front, record.turnaroundUrls.back, record.expressionSet[0].url, record.materialSwatches[0].url, record.scaleReferenceUrl]) {
      assert.ok(savedAssets.some((asset) => asset.relativePath === path), `${path} is written as a file`);
    }

    // Read back: the paths become file urls, and an older project that still holds an inline picture keeps it.
    savedProject.references[0].turnaroundUrls.side = 'data:image/png;base64,AQID';
    const loaded = await loadProjectFromFolder('/tmp/project');
    const back = loaded.references[0];
    assert.match(String(back.turnaroundUrls?.front), /^file:/);
    assert.equal(back.turnaroundUrls?.side, 'data:image/png;base64,AQID');
    assert.match(String(back.expressionSet?.[0].url), /^file:.*expression_e1\.jpg$/);
    assert.equal(back.expressionSet?.[1].url, '');
    assert.match(String(back.materialSwatches?.[0].url), /^file:/);
    assert.match(String(back.scaleReferenceUrl), /^file:/);
  } finally {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else delete (globalThis as { window?: unknown }).window;
  }
});
