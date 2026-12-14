const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const ds = require('./export-settings');
const duck = require('./export-autoduck.js');

const ffmpegPath = (() => { try { return require('ffmpeg-static'); } catch { return null; } })();

test('a clip is a voice when it carries word times, speech runs or a voice maker, else it is background', () => {
    assert.equal(duck.audioRoleOf({ type: 'audio', wordTimings: [{ word: 'a', start: 0, end: 1 }] }), 'voice');
    assert.equal(duck.audioRoleOf({ type: 'audio', speechRuns: [{ start: 0, end: 1 }] }), 'voice');
    assert.equal(duck.audioRoleOf({ type: 'audio', generatedBy: 'ElevenLabs' }), 'voice');
    assert.equal(duck.audioRoleOf({ type: 'audio', generatedBy: 'Sound-Mixdown' }), 'background');
    assert.equal(duck.audioRoleOf({ type: 'audio', name: 'theme.mp3', source: 'upload' }), 'background');
    assert.equal(duck.audioRoleOf({ type: 'video' }), null);
    assert.equal(duck.audioRoleOf(null), null);
});

test('a voice clip with speech runs is heard only where it speaks, in timeline time and speed', () => {
    const windows = duck.voiceWindowsOf({ start: 10, end: 20, sourceIn: 2, speed: 2, speechRuns: [{ start: 3, end: 5 }, { start: 30, end: 31 }, { start: 1, end: 2 }] });
    // runs at 3..5 s of the file: (3-2)/2 = 0.5 s after the clip start, to 1.5 s after it. The other two lie outside the clip.
    assert.deepEqual(windows, [{ start: 10.5, end: 11.5 }]);
    assert.deepEqual(duck.voiceWindowsOf({ start: 4, end: 6 }), [{ start: 4, end: 6 }]);
    assert.deepEqual(duck.voiceWindowsOf({ start: 6, end: 4 }), []);
});

test('lines closer than the dip share one dip; far apart lines each get their own', () => {
    assert.deepEqual(duck.mergeVoiceWindows([{ start: 1, end: 2 }, { start: 2.3, end: 3 }], 0.55), [{ start: 1, end: 3 }]);
    assert.equal(duck.mergeVoiceWindows([{ start: 1, end: 2 }, { start: 3, end: 4 }], 0.55).length, 2);
});

test('no expression when no voice reaches the clip, or the amount is zero', () => {
    assert.equal(duck.buildDuckExpression({ windows: [{ start: 50, end: 52 }], clipStart: 0, clipEnd: 10 }), null);
    assert.equal(duck.buildDuckExpression({ windows: [{ start: 1, end: 2 }], clipStart: 0, clipEnd: 10, amountDb: 0 }), null);
    assert.equal(duck.buildDuckExpression({ windows: [], clipStart: 0, clipEnd: 10 }), null);
});

test('only background clips get the dip, and only when a voice is present', () => {
    const entries = [
        { role: 'voice', start: 2, end: 4, speed: 1, sourceIn: 0 },
        { role: 'background', start: 0, end: 8, speed: 1, sourceIn: 0 },
        { role: null, start: 0, end: 8, speed: 1, sourceIn: 0 },
    ];
    const out = duck.applyAutoDuck(entries, { amountDb: 10 });
    assert.equal(out[0].duckExpr, undefined);
    assert.ok(out[1].duckExpr);
    assert.equal(out[2].duckExpr, undefined);
    assert.equal(entries[1].duckExpr, undefined, 'the list that came in is not changed');
    assert.equal(duck.applyAutoDuck(entries.filter((e) => e.role !== 'voice'), { amountDb: 10 }).find((e) => e.duckExpr), undefined);
    assert.equal(duck.applyAutoDuck(entries, null), entries);
});

test('the export settings keep the switch and the amount within range', () => {
    const off = ds.normalizeDeliveryOptions({ audio: { enabled: true } });
    assert.equal(off.audio.autoDuck, false);
    assert.equal(off.audio.autoDuckDb, 10);
    const on = ds.normalizeDeliveryOptions({ audio: { enabled: true, autoDuck: true, autoDuckDb: 99 } });
    assert.equal(on.audio.autoDuck, true);
    assert.equal(on.audio.autoDuckDb, 30);
    assert.equal(ds.normalizeDeliveryOptions({ audio: { autoDuck: true, autoDuckDb: 'x' } }).audio.autoDuckDb, 10);
});

test('the audio graph is unchanged without the switch and carries the dip with it', () => {
    const entries = [
        { inputIndex: 0, start: 2, end: 4, sourceIn: 0, sourceOut: 2, speed: 1, volume: 1, role: 'voice' },
        { inputIndex: 1, start: 0, end: 8, sourceIn: 0, sourceOut: 8, speed: 1, volume: 1, role: 'background' },
    ];
    const range = { start: 0, end: 8, duration: 8 };
    const plain = ds.buildAudioGraph({ entries, range }).filters.join(';');
    assert.ok(!plain.includes("volume='"));
    const ducked = ds.buildAudioGraph({ entries, range, autoDuck: { amountDb: 10, attack: 0.15, release: 0.4 } }).filters;
    assert.equal(ducked.filter((f) => f.includes("volume='")).length, 1, 'only the background clip is dipped');
    assert.ok(ducked[1].includes("volume='"));
    assert.ok(!ducked[0].includes("volume='"));
});

// Real ffmpeg: the level of the background sine under a voice window, measured from the rendered file.
const rms = (samples, from, to, rate) => {
    let sum = 0; let n = 0;
    for (let i = Math.floor(from * rate); i < Math.floor(to * rate); i += 1) { sum += samples[i] * samples[i]; n += 1; }
    return Math.sqrt(sum / Math.max(1, n));
};

test('real ffmpeg: the background goes down 10 dB under a voice with a 150 ms attack, and comes back after it', { skip: ffmpegPath ? false : 'ffmpeg-static is not installed' }, () => {
    const rate = 8000;
    const entries = [
        // the voice is silent here (volume 0) so that only the background is measured
        { inputIndex: 0, start: 2, end: 4, sourceIn: 0, sourceOut: 2, speed: 1, volume: 0, role: 'voice' },
        { inputIndex: 1, start: 0, end: 8, sourceIn: 0, sourceOut: 8, speed: 1, volume: 1, role: 'background' },
    ];
    const range = { start: 0, end: 8, duration: 8 };
    const graph = ds.buildAudioGraph({ entries, range, sampleRate: rate, channels: 1, limiter: false, autoDuck: { amountDb: 10, attack: 0.15, release: 0.4 } });
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'autoduck-'));
    try {
        const out = path.join(tmp, 'mix.raw');
        const run = spawnSync(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=8:sample_rate=8000', '-f', 'lavfi', '-i', 'sine=frequency=220:duration=8:sample_rate=8000',
            '-filter_complex', graph.filters.join(';'), '-map', '[' + graph.outLabel + ']', '-f', 'f32le', '-ac', '1', '-ar', String(rate), '-y', out], { encoding: 'utf8' });
        assert.equal(run.status, 0, run.stderr);
        const buffer = fs.readFileSync(out);
        const samples = new Float32Array(buffer.buffer, buffer.byteOffset, Math.floor(buffer.length / 4));
        assert.ok(samples.length >= 8 * rate - 10);
        const before = rms(samples, 0.5, 1.5, rate);
        const under = rms(samples, 2.3, 3.7, rate);
        const after = rms(samples, 5, 7, rate);
        const db = (value) => 20 * Math.log10(value);
        assert.ok(Math.abs(db(under / before) + 10) < 0.5, 'under the voice: ' + db(under / before).toFixed(2) + ' dB');
        assert.ok(Math.abs(db(after / before)) < 0.3, 'after the voice it is back: ' + db(after / before).toFixed(2) + ' dB');
        // halfway down the attack ramp (voice starts at 2.0, ramp 1.85 to 2.0): about half the drop in linear gain
        const mid = rms(samples, 1.915, 1.935, rate) / before;
        assert.ok(mid > 0.5 && mid < 0.85, 'mid ramp ' + mid.toFixed(2));
        // the ramp has not started a bit before it
        assert.ok(Math.abs(db(rms(samples, 1.7, 1.8, rate) / before)) < 0.3);
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
});
