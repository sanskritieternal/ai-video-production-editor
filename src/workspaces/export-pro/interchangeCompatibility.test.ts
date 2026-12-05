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

test('several tracks are written as lanes in FCPXML and as tracks in OTIO', () => {
    const project = { mediaItems: media, timelineTracks: tracks, timelineClips: [clip(), clip({ id: 'audio', mediaId: 'a1', trackId: 'audio-1', start: 0, end: 3, sourceIn: 0, sourceOut: 3 })] };
    assert.ok(assertInterchangeCompatible('fcpxml', project).warnings.some((warning) => /connected clips on lanes/.test(warning)));
    const fcpxml = buildFcpxmlFromTimeline(project);
    assert.match(fcpxml, /<gap name="Gap" offset="0\/30s" start="0\/30s" duration="120\/30s">/);
    assert.match(fcpxml, /<asset-clip [^>]*lane="-1" offset="0\/30s"[^>]*duration="90\/30s"/);
    assert.match(fcpxml, /<asset-clip [^>]*lane="1" offset="30\/30s"[^>]*duration="90\/30s"/);
    assert.doesNotMatch(buildFcpxmlFromTimeline({ ...project, timelineClips: [clip()] }), /lane=|<gap/);
    const withDisabled = [clip(), clip({ id: 'off', trackId: 'audio-1', mediaId: 'a1', disabled: true })];
    assert.doesNotMatch(buildFcpxmlFromTimeline({ ...project, timelineClips: withDisabled }), /lane=/, 'a disabled clip is not written');
    assertInterchangeCompatible('otio', project);
    const otio = JSON.parse(buildOpenTimelineIOFromTimeline(project));
    assert.deepEqual(otio.tracks.children.map((track: { kind: string }) => track.kind), ['Video', 'Audio']);
});

test('overlaps fail preflight; lossy clip features are reported as warnings and the clips are written as plain cuts (E-007)', () => {
    const overlap = { mediaItems: media, timelineTracks: tracks, timelineClips: [clip(), clip({ id: 'clip-2', start: 3, end: 6, sourceIn: 0, sourceOut: 3 })] };
    assert.throws(() => assertInterchangeCompatible('otio', overlap), /cannot serialize overlaps/);
    const transitionType: NonNullable<TimelineClip['transitionOut']>['type'] = 'Cross Fade' as NonNullable<TimelineClip['transitionOut']>['type'];
    const transition = { mediaItems: media, timelineTracks: tracks, timelineClips: [clip({ transitionOut: { type: transitionType, duration: 0.5 } })] };
    const report = assertInterchangeCompatible('fcpxml', transition);
    assert.equal(report.blockers.length, 0, 'a transition no longer blocks the export');
    assert.ok(report.warnings.some((w) => /does not carry transitions/.test(w) && /plain cuts/.test(w)), 'but the user is told what is left out');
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

test('EDL, SRT and VTT are interchange formats with their own notes; an EDL refuses overlaps on one track', () => {
    const overlap = { mediaItems: media, timelineTracks: tracks, timelineClips: [clip(), clip({ id: 'clip-2', start: 3, end: 6, sourceIn: 0, sourceOut: 3 })] };
    assert.throws(() => assertInterchangeCompatible('edl', overlap), /cannot hold overlapping clips/);
    const ok = { mediaItems: media, timelineTracks: tracks, timelineClips: [clip()] };
    assert.equal(inspectInterchangeCompatibility('edl', ok).blockers.length, 0);
    assert.ok(inspectInterchangeCompatibility('edl', ok).warnings.some((w) => /cuts, source and record timecodes/.test(w)));
    assert.equal(inspectInterchangeCompatibility('srt', ok).blockers.length, 0);
    assert.match(inspectInterchangeCompatibility('vtt', ok).targets.join(' '), /subtitle/);
});
