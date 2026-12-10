import assert from 'node:assert/strict';
import test from 'node:test';
import { describeInlineData, findInlinePictureData, INLINE_DATA_MIN_CHARS, summarizeInlineData } from './projectInlineData.ts';
import { loadProjectFromFolder, saveProjectToFolder } from './projectService.ts';

const big = (letter: string, chars = 150_000) => `data:image/jpeg;base64,${letter.repeat(chars)}`;

test('inline picture data is found anywhere in a project record, with its path and size', () => {
  const record = {
    name: 'p',
    references: [{ id: 'a', futureSketchUrl: big('A'), turnaroundUrls: { front: 'media/images/x.jpg' } }, { id: 'b', list: [{ url: big('B', 300_000) }] }],
    note: 'x'.repeat(INLINE_DATA_MIN_CHARS + 10),            // long text that is not a data url
    icon: 'data:image/png;base64,AQID',                         // a tiny data url
    shortPath: 'media/images/references/mira_v1.jpg',
  };
  const hits = findInlinePictureData(record);
  assert.deepEqual(hits.map((hit) => hit.path), ['$.references[0].futureSketchUrl', '$.references[1].list[0].url']);
  assert.ok(hits[0].kilobytes >= 146 && hits[0].kilobytes <= 148);
  assert.ok(hits[1].kilobytes >= 292);
  assert.deepEqual(findInlinePictureData({ a: 'media/x.jpg', b: ['data:image/png;base64,AQID'] }), []);
});

test('the scan stops at the limit and on very deep records', () => {
  const many = { items: Array.from({ length: 30 }, (_, i) => ({ i, url: big('C', 1000) })) };
  assert.equal(findInlinePictureData(many, 500, 7).length, 7);
  let deep: Record<string, unknown> = { url: big('D') };
  for (let i = 0; i < 40; i += 1) deep = { next: deep };
  assert.deepEqual(findInlinePictureData(deep), [], 'a record nested far deeper than any project is not walked');
});

test('the summary and the sentence for the log', () => {
  assert.equal(summarizeInlineData([]), null);
  const summary = summarizeInlineData(findInlinePictureData({ a: big('A'), b: big('B'), c: big('C'), d: big('D'), e: big('E'), f: big('F'), g: big('G') }))!;
  assert.equal(summary.count, 7);
  assert.equal(summary.fields.length, 5);
  assert.ok(summary.megabytes > 0.9 && summary.megabytes < 1.2);
  const text = describeInlineData(summary);
  assert.match(text, /7 pictures are stored inside project\.json/);
  assert.match(text, /and 2 more/);
  assert.match(describeInlineData({ count: 1, megabytes: 1.1, fields: ['$.a'] }), /1 picture is stored inside project\.json.*rewrites it/);
});

const withProjectApi = async (run: (api: { saved: () => any }) => Promise<void>) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  let savedProject: any = null;
  const api = {
    saveProject: async ({ project }: { project: any }) => { savedProject = project; return { ok: true }; },
    loadProject: async () => ({ project: savedProject }),
  };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { electron: { project: api } } });
  try { await run({ saved: () => savedProject }); } finally {
    if (original) Object.defineProperty(globalThis, 'window', original); else delete (globalThis as { window?: unknown }).window;
  }
};
const baseSnapshot = (references: any[], shotPrompts: any[] = []) => ({
  storyBible: { logline: '', characters: [], plotBeats: '', script: '', productionGuidelines: '' } as any,
  references, avatars: [], mediaItems: [], timelineClips: [], timelineTracks: [], waveformCache: {}, projectHub: { shotPrompts },
}) as any;

test('a save reports and logs a picture field the saver does not know, and the project still saves and opens', async () => {
  const warnings: string[] = [];
  const realWarn = console.warn;
  console.warn = (...args: unknown[]) => { warnings.push(args.join(' ')); };
  try {
    await withProjectApi(async ({ saved }) => {
      const result = await saveProjectToFolder('/tmp/project', baseSnapshot([
        { id: 'c1', type: 'character', name: 'Mira', description: '', prompt: '', imageUrl: null, isGenerating: false, futureSketchUrl: big('S') },
      ]), 'Test project');
      assert.equal(result.inlineData?.count, 1);
      assert.deepEqual(result.inlineData?.fields, ['$.references[0].futureSketchUrl']);
      assert.ok(typeof result.savedAt === 'string');
      assert.equal(warnings.length, 1);
      assert.match(warnings[0], /\[project save\] 1 picture is stored inside project\.json/);
      assert.equal(saved().references[0].futureSketchUrl.length > 100_000, true, 'the field is saved as it is, not rewritten');
      const loaded = await loadProjectFromFolder('/tmp/project');
      assert.equal(loaded.references[0].name, 'Mira');
    });
  } finally { console.warn = realWarn; }
});

test('every picture field the saver knows is written as a file, so the guard stays quiet (coverage of the known fields)', async () => {
  const warnings: string[] = [];
  const realWarn = console.warn;
  console.warn = (...args: unknown[]) => { warnings.push(args.join(' ')); };
  try {
    await withProjectApi(async () => {
      const result = await saveProjectToFolder('/tmp/project', baseSnapshot([{
        id: 'c1', type: 'character', name: 'Mira', description: '', prompt: '', isGenerating: false,
        imageUrl: big('A'), imageVersions: [big('B'), big('C')], multiAngleUrls: [big('D')], swimsuitBaseUrl: big('E'),
        turnaroundUrls: { front: big('F'), side: big('G'), back: big('H') },
        expressionSet: [{ id: 'e1', label: 'Happy', url: big('I') }],
        materialSwatches: [{ id: 's1', label: 'leather', url: big('J') }],
        scaleReferenceUrl: big('K'),
        characterSheetUrl: big('P'), characterSheetVersions: [big('P'), big('Q')],
        creature: { clayUrl: big('R'), claySheetUrl: big('S'), faceUrl: big('T'), finalUrl: big('U'), materials: [{ id: 'm1', part: 'horn', material: 'bone', url: big('V') }] },
        outfits: [{ id: 'o1', name: 'Road kit', prompt: 'x', imageUrl: big('L'), clothingReferenceUrls: [big('M')], multiAngleUrls: [big('N')] }],
      }], [{ shot: 1, prompt: 'p', description: 'd', characters: [], environment: null, imageUrl: big('O'), imageVersions: [big('O')] }]), 'Test project');
      assert.equal(result.inlineData, null, `unexpected inline fields: ${JSON.stringify(result.inlineData?.fields)}`);
    });
  } finally { console.warn = realWarn; }
  assert.deepEqual(warnings, []);
});
