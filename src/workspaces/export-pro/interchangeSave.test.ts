import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { MediaItem, TimelineClip, TimelineTrack } from '../../types.ts';
import { buildOpenTimelineIOFromTimeline } from '../../utils/openTimelineIOExport.ts';
import { INTERCHANGE_FOLDER, displayProjectPath, interchangeFileName, saveInterchangeFile } from './interchangeSave.ts';

test('with a project folder the file is written to exports/interchange through the bridge', async () => {
    const written: Array<{ folderPath: string; relativePath: string; data: string; encoding?: string }> = [];
    let downloads = 0;
    const result = await saveInterchangeFile({
        folderPath: 'F:\\Projects\\Juno',
        fileName: 'Juno.fcpxml',
        text: '<fcpxml/>',
        mimeType: 'application/xml',
        bridge: { writeProjectFile: async (payload) => { written.push(payload); return { ok: true }; } },
        saveAs: () => { downloads += 1; },
    });
    assert.equal(downloads, 0);
    assert.deepEqual(written, [{ folderPath: 'F:\\Projects\\Juno', relativePath: `${INTERCHANGE_FOLDER}/Juno.fcpxml`, data: '<fcpxml/>', encoding: 'utf8' }]);
    assert.equal(result.location, 'project');
    assert.equal(result.outputPath, 'F:\\Projects\\Juno\\exports\\interchange\\Juno.fcpxml');
});

test('without a project folder, or without the bridge, the save-as fallback runs', async () => {
    const calls: string[] = [];
    const saveAs = (name: string) => { calls.push(name); };
    const noFolder = await saveInterchangeFile({ folderPath: null, fileName: 'a.edl', text: 'x', mimeType: 'text/plain', bridge: { writeProjectFile: async () => ({ ok: true }) }, saveAs });
    const noBridge = await saveInterchangeFile({ folderPath: '/p', fileName: 'b.edl', text: 'x', mimeType: 'text/plain', bridge: null, saveAs });
    assert.deepEqual(calls, ['a.edl', 'b.edl']);
    assert.deepEqual([noFolder.location, noBridge.location], ['download', 'download']);
    assert.equal(noFolder.outputPath, 'a.edl');
});

test('a failed write is an error, not a silent download', async () => {
    let downloads = 0;
    const saveAs = () => { downloads += 1; };
    await assert.rejects(saveInterchangeFile({ folderPath: '/p', fileName: 'a.otio', text: 'x', mimeType: 'application/json', bridge: { writeProjectFile: async () => ({ ok: false }) }, saveAs }), /Could not save a\.otio/);
    await assert.rejects(saveInterchangeFile({ folderPath: '/p', fileName: 'a.otio', text: 'x', mimeType: 'application/json', bridge: { writeProjectFile: async () => { throw new Error('disk full'); } }, saveAs }), /disk full/);
    assert.equal(downloads, 0);
});

test('file names cannot leave the interchange folder', () => {
    assert.equal(interchangeFileName('../../evil.xml'), 'evil.xml');
    assert.equal(interchangeFileName('C:\\x\\y:z.otio'), 'y_z.otio');
    assert.equal(interchangeFileName(''), 'interchange.txt');
    assert.equal(displayProjectPath('/home/me/proj/', 'exports/interchange/a.otio'), '/home/me/proj/exports/interchange/a.otio');
});

const media: MediaItem[] = [
    { id: 'v1', name: 'Hero.mov', type: 'video', source: 'upload', sourceUrl: 'file:///F:/QA/Hero.mov', url: 'file:///F:/QA/Hero.mov', duration: 20 },
    { id: 'v2', name: 'Cutaway.mov', type: 'video', source: 'upload', sourceUrl: 'file:///F:/QA/Cutaway.mov', url: 'file:///F:/QA/Cutaway.mov', duration: 8 },
    { id: 'a1', name: 'Voice.wav', type: 'audio', source: 'upload', sourceUrl: 'file:///F:/QA/Voice.wav', url: 'file:///F:/QA/Voice.wav', duration: 12 },
];
const tracks: TimelineTrack[] = [
    { id: 'video-1', name: 'V1', type: 'video', isLocked: false, isMuted: false },
    { id: 'audio-1', name: 'A1', type: 'audio', isLocked: false, isMuted: false },
];
const clip = (patch: Partial<TimelineClip>): TimelineClip => ({
    id: 'c', mediaId: 'v1', trackId: 'video-1', start: 0, end: 1, duration: 1, sourceIn: 0, sourceOut: 1, speed: 1, effect: null, ...patch,
});
const clips: TimelineClip[] = [
    clip({ id: 'c1', start: 1, end: 3.5, duration: 2.5, sourceIn: 2, sourceOut: 4.5 }),
    clip({ id: 'c2', mediaId: 'v2', start: 5, end: 8, duration: 3, sourceIn: 0.5, sourceOut: 3.5 }),
    clip({ id: 'c3', mediaId: 'a1', trackId: 'audio-1', start: 0, end: 6, duration: 6, sourceIn: 1, sourceOut: 7 }),
];
const FPS = 24;

type OtioTime = { OTIO_SCHEMA: string; value: number; rate: number };
type OtioRange = { start_time: OtioTime; duration: OtioTime };
type OtioChild = { OTIO_SCHEMA: string; name: string; source_range: OtioRange };
type OtioTrack = { kind: string; name: string; children: OtioChild[]; metadata: { ai_video_editor: { track_id: string } } };

const buildOtio = () => JSON.parse(buildOpenTimelineIOFromTimeline({ projectName: 'Check', fps: FPS, width: 1920, height: 1080, mediaItems: media, timelineClips: clips, timelineTracks: tracks }));

test('OTIO clip ranges match the timeline (pure JS parse)', () => {
    const otio = buildOtio();
    assert.equal(otio.OTIO_SCHEMA, 'Timeline.1');
    const otioTracks = otio.tracks.children as OtioTrack[];
    assert.equal(otioTracks.length, 2);
    for (const track of otioTracks) {
        const trackId = track.metadata.ai_video_editor.track_id;
        const expected = clips.filter((c) => c.trackId === trackId).sort((a, b) => a.start - b.start);
        const otioClips = track.children.filter((child) => child.OTIO_SCHEMA === 'Clip.2');
        assert.equal(otioClips.length, expected.length, `clip count on ${track.name}`);
        // Walk the track the way a reader does: gaps and clips add up to each clip's timeline start.
        let cursor = 0;
        let index = 0;
        for (const child of track.children) {
            assert.equal(child.source_range.duration.rate, FPS);
            const frames = child.source_range.duration.value;
            if (child.OTIO_SCHEMA === 'Clip.2') {
                const want = expected[index++];
                assert.equal(cursor, Math.round(want.start * FPS), `timeline start of ${want.id}`);
                assert.equal(frames, Math.round((want.end - want.start) * FPS), `duration of ${want.id}`);
                assert.equal(child.source_range.start_time.value, Math.round((want.sourceIn ?? 0) * FPS), `source start of ${want.id}`);
            }
            cursor += frames;
        }
    }
    const video = otioTracks.find((t) => t.kind === 'Video')!;
    assert.deepEqual(video.children.map((c) => c.OTIO_SCHEMA), ['Gap.1', 'Clip.2', 'Gap.1', 'Clip.2']);
});

const pythonWithOtio = (): string | null => {
    for (const exe of ['python', 'python3', 'py']) {
        const probe = spawnSync(exe, ['-c', 'import opentimelineio'], { encoding: 'utf8' });
        if (probe.status === 0) return exe;
    }
    return null;
};
const python = pythonWithOtio();

test('OTIO round-trips through the opentimelineio python package (skipped when it is not installed)', { skip: python ? false : 'python package opentimelineio is not installed' }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'otio-'));
    try {
        const file = join(dir, 'check.otio');
        writeFileSync(file, buildOpenTimelineIOFromTimeline({ projectName: 'Check', fps: FPS, width: 1920, height: 1080, mediaItems: media, timelineClips: clips, timelineTracks: tracks }));
        const script = [
            'import json, sys, opentimelineio as otio',
            'tl = otio.adapters.read_from_file(sys.argv[1])',
            'out = []',
            'for tr in tl.tracks:',
            '    for c in tr.find_clips():',
            '        r = tr.range_of_child(c)',
            '        out.append([tr.name, c.name, r.start_time.to_frames(), r.duration.to_frames(), c.source_range.start_time.to_frames()])',
            'print(json.dumps(out))',
        ].join('\n');
        const run = spawnSync(python!, ['-c', script, file], { encoding: 'utf8' });
        assert.equal(run.status, 0, run.stderr);
        const rows = JSON.parse(run.stdout) as Array<[string, string, number, number, number]>;
        const byName = new Map(rows.map((row) => [row[1], row]));
        const hero = byName.get('Hero.mov')!;
        assert.deepEqual(hero.slice(2), [24, 60, 48]);
        const cutaway = byName.get('Cutaway.mov')!;
        assert.deepEqual(cutaway.slice(2), [120, 72, 12]);
        assert.equal(rows.length, 3);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});
