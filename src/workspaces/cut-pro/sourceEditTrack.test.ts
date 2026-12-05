import test from 'node:test';
import assert from 'node:assert/strict';

import { resolveSourceEditTrack } from './sourceEditTrack.ts';
import type { CutTrack } from './editOps.ts';

const track = (id: string, type: 'video' | 'audio', extra: Partial<CutTrack> = {}): CutTrack => ({ id, type, isLocked: false, ...extra });
const tracks = [track('v1', 'video'), track('v2', 'video'), track('a1', 'audio'), track('a2', 'audio')];
const idOf = (result: ReturnType<typeof resolveSourceEditTrack>) => (result.track ? result.track.id : result.message);

test('the active track takes the edit when it fits', () => {
    assert.equal(idOf(resolveSourceEditTrack(tracks, 'video', { activeTrackId: 'v2' })), 'v2');
    assert.equal(idOf(resolveSourceEditTrack(tracks, 'audio', { activeTrackId: 'a2' })), 'a2');
});

// APP-414: adding audio (an import, separated stems) makes an audio track the active one.
test('a video edit still finds Video 1 when the active track is an audio track', () => {
    assert.equal(idOf(resolveSourceEditTrack(tracks, 'video', { activeTrackId: 'a1' })), 'v1');
    assert.equal(idOf(resolveSourceEditTrack(tracks, 'audio', { activeTrackId: 'v1' })), 'a1');
});

test('an active track that is gone or locked does not block the edit', () => {
    assert.equal(idOf(resolveSourceEditTrack(tracks, 'video', { activeTrackId: 'deleted' })), 'v1');
    assert.equal(idOf(resolveSourceEditTrack([track('v1', 'video', { isLocked: true }), track('v2', 'video')], 'video', { activeTrackId: 'v1' })), 'v2');
});

test('without a usable active track the targeted one wins over the first', () => {
    const targeted = [track('v1', 'video'), track('v2', 'video', { isTargeted: true }), track('a1', 'audio')];
    assert.equal(idOf(resolveSourceEditTrack(targeted, 'video', { activeTrackId: 'a1' })), 'v2');
});

test('a named track is never swapped for another one, and the message says why', () => {
    assert.equal(idOf(resolveSourceEditTrack(tracks, 'video', { trackId: 'v2', activeTrackId: 'v1' })), 'v2');
    assert.equal(idOf(resolveSourceEditTrack(tracks, 'video', { trackId: 'a1' })), 'The target track is an audio track; this media needs a video track.');
    assert.equal(idOf(resolveSourceEditTrack(tracks, 'video', { trackId: 'gone' })), 'The target track no longer exists.');
    assert.equal(idOf(resolveSourceEditTrack([track('v1', 'video', { isLocked: true })], 'video', { trackId: 'v1' })), 'The target track is locked.');
});

test('when no track can take the edit the message says why', () => {
    const locked = [track('v1', 'video', { isLocked: true }), track('v2', 'video', { isLocked: true }), track('a1', 'audio')];
    assert.equal(idOf(resolveSourceEditTrack(locked, 'video', {})), 'No unlocked video track available: every video track is locked (2).');
    assert.equal(idOf(resolveSourceEditTrack([track('a1', 'audio')], 'video', {})), 'No unlocked video track available: the sequence has no video track.');
});
