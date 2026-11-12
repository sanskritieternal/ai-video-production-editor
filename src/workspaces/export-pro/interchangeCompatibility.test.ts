import test from 'node:test';
import assert from 'node:assert/strict';
import type { MediaItem, TimelineClip, TimelineTrack } from '../../types.ts';
import { buildFcpxmlFromTimeline } from '../../utils/fcpxmlExport.ts';
import { buildOpenTimelineIOFromTimeline } from '../../utils/openTimelineIOExport.ts';
import { assertInterchangeCompatible, inspectInterchangeCompatibility } from './interchangeCompatibility.ts';

const media: MediaItem[] = [
    { id: 'v1', name: 'Café 東京 & hero.mov', type: 'video', source: 'upload', sourceUrl: 'file:///F:/QA/Caf%C3%A9%20%E6%9D%B1%E4%BA%AC%20%26%20hero.mov', url: 'file:///F:/QA/proxy.mov', duration: 12 },
    { id: 'a1', name: 'Voice.wav', type: 'audio', source: 'upload', sourceUrl: 'file:///F:/QA/Voice.wav', url: 'file:///F:/QA/Voice.wav', duration: 12 },
];
const tracks: TimelineTrack[] = [
    { id: 'video-1', name: 'V1', type: 'video', isLocked: false, isMuted: false },
    { id: 'audio-1', name: 'A1', type: 'audio', isLocked: false, isMuted: false },
];
const clip = (patch: Partial<TimelineClip> = {}): TimelineClip => ({
    id: 'clip-1', mediaId: 'v1', trackId: 'video-1', start: 1, end: 4, duration: 3,
    sourceIn: 2, sourceOut: 5, speed: 1, effect: null, ...patch,
});
test('simple trimmed Unicode-path fixtures produce structurally linked FCPXML and OTIO', () => {
    const project = { mediaItems: media, timelineTracks: tracks, timelineClips: [clip()] };
    const fcpxml = buildFcpxmlFromTimeline(project);
    assert.match(fcpxml, /<fcpxml version="1\.10">/);
    assert.match(fcpxml, /name="Café 東京 &amp; hero\.mov"/);
    assert.match(fcpxml, /src="file:\/\/\/F:\/QA\/Caf%C3%A9%20%E6%9D%B1%E4%BA%AC%20%26%20hero\.mov"/);
    const assetIds = [...fcpxml.matchAll(/<asset id="([^"]+)"/g)].map((match) => match[1]);
    const refs = [...fcpxml.matchAll(/<asset-clip[^>]+ref="([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual(refs, assetIds);
    assert.deepEqual(assertInterchangeCompatible('fcpxml', project).blockers, []);

    const otio = JSON.parse(buildOpenTimelineIOFromTimeline(project));
    assert.equal(otio.OTIO_SCHEMA, 'Timeline.1');
    assert.equal(otio.tracks.children[0].children[1].name, 'Café 東京 & hero.mov');
    assert.equal(otio.tracks.children[0].children[1].source_range.start_time.value, 60);
    assert.equal(otio.tracks.children[0].children[1].source_range.duration.value, 90);
});

test('multi-track FCPXML is rejected while non-overlapping multi-track OTIO is preserved', () => {
    const project = { mediaItems: media, timelineTracks: tracks, timelineClips: [clip(), clip({ id: 'audio', mediaId: 'a1', trackId: 'audio-1', start: 0, end: 3, sourceIn: 0, sourceOut: 3 })] };
    assert.throws(() => assertInterchangeCompatible('fcpxml', project), /supports one active timeline track/);
    assertInterchangeCompatible('otio', project);
    const otio = JSON.parse(buildOpenTimelineIOFromTimeline(project));
    assert.deepEqual(otio.tracks.children.map((track: { kind: string }) => track.kind), ['Video', 'Audio']);
});

test('overlaps and lossy clip features fail preflight instead of silently disappearing', () => {
    const overlap = { mediaItems: media, timelineTracks: tracks, timelineClips: [clip(), clip({ id: 'clip-2', start: 3, end: 6, sourceIn: 0, sourceOut: 3 })] };
    assert.throws(() => assertInterchangeCompatible('otio', overlap), /cannot serialize overlaps/);
    const transitionType: NonNullable<TimelineClip['transitionOut']>['type'] = 'Cross Fade' as NonNullable<TimelineClip['transitionOut']>['type'];
    const transition = { mediaItems: media, timelineTracks: tracks, timelineClips: [clip({ transitionOut: { type: transitionType, duration: 0.5 } })] };
    assert.throws(() => assertInterchangeCompatible('fcpxml', transition), /does not preserve transitions/);
});

test('muted tracks do not cause false multi-track blockers', () => {
    const mutedTracks = tracks.map((track) => track.id === 'audio-1' ? { ...track, isMuted: true } : track);
    const project = { mediaItems: media, timelineTracks: mutedTracks, timelineClips: [clip(), clip({ id: 'audio', mediaId: 'a1', trackId: 'audio-1', start: 0, end: 3 })] };
    assert.equal(inspectInterchangeCompatibility('fcpxml', project).blockers.length, 0);
});

test('empty and missing/relink-unsafe media fail clearly', () => {
    assert.throws(() => buildFcpxmlFromTimeline({ mediaItems: [], timelineTracks: tracks, timelineClips: [] }), /No exportable clips/i);
    const unsafe = [{ ...media[0], sourceUrl: undefined, url: 'blob:http://localhost/preview' }];
    assert.throws(() => buildOpenTimelineIOFromTimeline({ mediaItems: unsafe, timelineTracks: tracks, timelineClips: [clip()] }), /file:\/\/ or http\(s\) source/);
});
