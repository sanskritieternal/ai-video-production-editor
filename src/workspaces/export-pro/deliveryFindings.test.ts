import test from 'node:test';
import assert from 'node:assert/strict';

import {
    canCheckDelivery,
    findingsSummary,
    keepMarksFor,
    sanitizeFindings,
    sanitizeSkipped,
    setAccepted,
    splitFindings,
    type DeliveryFinding,
} from './deliveryFindings.ts';
import { createDefaultExportState, deserializeExportState, serializeExportState, updateJob } from './exportState.ts';
import { runExportCommand } from './commands.ts';

const finding = (code: string, start: number | null, end: number | null): DeliveryFinding => ({
    code, severity: 'warning', start, end, key: `${code}:${start === null ? '' : start.toFixed(2)}-${end === null ? '' : end.toFixed(2)}`, message: `${code} message`, evidence: `${code} evidence`,
});
const frozen = finding('frozen-frames', 2, 4);
const silence = finding('silence', 3, 5);
const rate = finding('frame-rate', null, null);

test('findings from the bridge are kept only when they have the shape of a finding', () => {
    const raw = [
        { code: 'silence', key: 'silence:3.00-5.00', message: 'quiet', start: 3, end: 5, evidence: 'x', severity: 'warning' },
        { code: 'frame-rate', key: 'frame-rate:-', message: 'rate', evidence: 'y' },
        { code: 'bad', key: 'bad', message: 'text start', start: 'soon', end: 1 },
        { key: 'no-code', message: 'm' },
        null,
        'text',
    ];
    const kept = sanitizeFindings(raw);
    assert.deepEqual(kept.map((f) => f.key), ['silence:3.00-5.00', 'frame-rate:-']);
    assert.equal(kept[1].start, null);
    assert.deepEqual(sanitizeFindings(undefined), []);
    assert.deepEqual(sanitizeSkipped(['a', 3, 'b']), ['a', 'b']);
});

test('problems come first and accepted ones second; a mark can be set, taken back and not doubled', () => {
    const all = [frozen, silence, rate];
    let marks = setAccepted(undefined, silence.key, true);
    marks = setAccepted(marks, silence.key, true);
    assert.deepEqual(marks, [silence.key]);
    const split = splitFindings(all, marks);
    assert.deepEqual(split.open.map((f) => f.code), ['frozen-frames', 'frame-rate']);
    assert.deepEqual(split.accepted.map((f) => f.code), ['silence']);
    assert.deepEqual(setAccepted(marks, silence.key, false), []);
    assert.deepEqual(splitFindings(undefined, undefined), { open: [], accepted: [] });
});

test('after a new check only the marks of findings that are still there are kept', () => {
    assert.deepEqual(keepMarksFor([silence.key, frozen.key], [frozen, rate]), [frozen.key]);
    assert.deepEqual(keepMarksFor(undefined, [frozen]), []);
});

test('the summary says not checked, nothing found, or how many are left', () => {
    assert.equal(findingsSummary({}, undefined), 'Not checked yet.');
    assert.equal(findingsSummary({ checkedAt: 1, findings: [] }, undefined), 'Nothing found.');
    assert.equal(findingsSummary({ checkedAt: 1, findings: [frozen, silence, rate] }, [silence.key]), '2 to look at, 1 accepted.');
    assert.equal(findingsSummary({ checkedAt: 1, findings: [silence] }, [silence.key]), '1 accepted.');
});

test('only a finished video file can be checked', () => {
    assert.equal(canCheckDelivery({ kind: 'media', status: 'done', outputPath: 'C:/x/a.mp4' }), true);
    assert.equal(canCheckDelivery({ kind: 'media', status: 'running', outputPath: 'C:/x/a.mp4' }), false);
    assert.equal(canCheckDelivery({ kind: 'media', status: 'done', outputPath: null }), false);
    assert.equal(canCheckDelivery({ kind: 'interchange', status: 'done', outputPath: 'C:/x/a.fcpxml' }), false);
    assert.equal(canCheckDelivery({ kind: 'still', status: 'done', outputPath: 'C:/x/a.png' }), false);
});

test('accepting is a job command: it marks one job only, takes back, and Reset clears findings and marks (a new file starts clean)', () => {
    const ctx = { timelineDuration: 10, stillTime: 2, timelineName: 'Seq', now: 1, makeId: (() => { let n = 0; return () => `k${++n}`; })() };
    let state = runExportCommand(createDefaultExportState(), 'export.queue.add', { kinds: ['media', 'still'] }, ctx);
    const [first, second] = state.queue;
    state = updateJob(state, first.id, { status: 'done', outputPath: 'C:/x/a.mp4', findings: [frozen, silence], checkedAt: 5 });
    state = runExportCommand(state, 'export.queue.acceptFinding', { jobId: first.id, key: silence.key });
    assert.deepEqual(state.queue[0].acceptedFindings, [silence.key]);
    assert.equal(state.queue[1].acceptedFindings, undefined, 'the other job is untouched');
    assert.equal(second.id, state.queue[1].id);
    const round = deserializeExportState(serializeExportState(state));
    assert.deepEqual(round.queue[0].acceptedFindings, [silence.key], 'the mark is saved with the job');
    assert.equal(round.queue[0].findings?.length, 2);
    state = runExportCommand(state, 'export.queue.acceptFinding', { jobId: first.id, key: silence.key, accepted: false });
    assert.deepEqual(state.queue[0].acceptedFindings, []);
    state = runExportCommand(state, 'export.queue.acceptFinding', { jobId: first.id, key: frozen.key });
    state = runExportCommand(state, 'export.queue.retry', { jobId: first.id });
    const reset = state.queue[0];
    assert.equal(reset.status, 'pending');
    assert.equal(reset.findings, undefined);
    assert.equal(reset.acceptedFindings, undefined);
    assert.equal(reset.checkedAt, undefined);
});

test('an old saved job with no check fields still loads', () => {
    const state = createDefaultExportState();
    const raw = JSON.stringify({ ...JSON.parse(serializeExportState(state)), queue: [{ id: 'old', kind: 'media', status: 'done', outputPath: 'C:/x/old.mp4' }] });
    const loaded = deserializeExportState(raw);
    assert.equal(loaded.queue.length, 1);
    assert.equal(loaded.queue[0].findings, undefined);
    assert.equal(findingsSummary(loaded.queue[0], loaded.queue[0].acceptedFindings), 'Not checked yet.');
});
