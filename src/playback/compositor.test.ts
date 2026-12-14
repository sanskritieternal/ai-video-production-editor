import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createCompositorScratch, drawFrame } from './compositor.ts';
import { recordScenarios, buildScenarios } from './compositorHarness.ts';

// The golden log was recorded from the drawing code as it was inside PreviewPlayer.tsx, before it was pulled out (plan 89, stage 1).
// Every canvas call, property set and change to a media element is compared in order, for each effect, transition, LUT, chroma key,
// speed ramp, text overlay and track state, paused and playing.
const golden = JSON.parse(fs.readFileSync(new URL('./compositor.golden.json', import.meta.url), 'utf8')) as Array<{ name: string; log: string[] }>;

const recorded = recordScenarios((env) => drawFrame(env as never), () => createCompositorScratch());

test('the compositor has a golden log for every scenario', () => {
    assert.deepEqual(golden.map((entry) => entry.name), buildScenarios().map((scenario) => scenario.name));
    assert.ok(golden.length >= 20);
});

for (const entry of golden) {
    test(`compositor draws the same as the preview player did: ${entry.name}`, () => {
        const now = recorded.find((item) => item.name === entry.name);
        assert.ok(now, 'scenario ran');
        const length = Math.max(now.log.length, entry.log.length);
        for (let i = 0; i < length; i += 1) {
            if (now.log[i] !== entry.log[i]) {
                assert.fail(`first difference at call ${i}\n  before: ${entry.log[i]}\n  now:    ${now.log[i]}\n  (before ${entry.log.length} calls, now ${now.log.length})`);
            }
        }
    });
}

test('the golden log covers LUT, chroma key, grain, text and sound sync', () => {
    const all = golden.flatMap((entry) => entry.log).join('\n');
    for (const needle of ['putImageData(sum=', 'createPattern', 'strokeText', 'fillText', '.play()', '.pause()', '.playbackRate=', '.currentTime=', 'createRadialGradient', 'globalCompositeOperation="screen"']) {
        assert.ok(all.includes(needle), `golden covers ${needle}`);
    }
});
test('skipPicture keeps the media in step but paints nothing (a section that plays from its rendered file)', () => {
    const skipped = recordScenarios((env) => drawFrame({ ...(env as object), skipPicture: true } as never), () => createCompositorScratch());
    const mediaOnly = (lines: string[]) => lines.filter((line) => line.startsWith('el:')).join('|');
    for (const entry of skipped) {
        assert.equal(entry.log.filter((line) => line.startsWith('canvas#')).length, 0, `${entry.name}: no canvas call`);
    }
    // Where no transition is drawn, the sound sync is exactly what live drawing does.
    for (const name of ['plain video, paused and playing', 'track state, disabled clip, solo, mute, speed ramp']) {
        const quiet = skipped.find((item) => item.name === name)!;
        const live = recorded.find((item) => item.name === name)!;
        assert.ok(mediaOnly(live.log).length > 0);
        assert.equal(mediaOnly(quiet.log), mediaOnly(live.log), name);
    }
});
