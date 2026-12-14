import test from 'node:test';
import assert from 'node:assert/strict';
import { FramePipeline } from './renderCachePipeline.ts';

const bytes = (...values: number[]) => new Uint8Array(values);
const later = <T,>(value: T, ms: number) => new Promise<T>((resolve) => { setTimeout(() => resolve(value), ms); });

test('FramePipeline sends pictures in the order they were added, even when a later one is encoded first', async () => {
    const sent: number[] = [];
    const pipeline = new FramePipeline(async (data) => { sent.push(data[0]); }, 4);
    await pipeline.add(later(bytes(1), 30));
    await pipeline.add(later(bytes(2), 5));
    await pipeline.add(later(bytes(3), 15));
    await pipeline.drain();
    assert.deepEqual(sent, [1, 2, 3]);
    assert.equal(pipeline.sent, 3);
});

test('FramePipeline holds the caller back only when `depth` pictures wait to be sent', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const sent: number[] = [];
    const pipeline = new FramePipeline(async (data) => { await gate; sent.push(data[0]); }, 2);
    await pipeline.add(Promise.resolve(bytes(1)));
    let secondReturned = false;
    const second = pipeline.add(Promise.resolve(bytes(2))).then(() => { secondReturned = true; });
    await later(null, 20);
    assert.equal(secondReturned, false, 'two pictures wait: the second add has to wait for the first send');
    release();
    await second;
    await pipeline.drain();
    assert.deepEqual(sent, [1, 2]);
});

test('FramePipeline reports how many pictures were sent', async () => {
    const counts: number[] = [];
    const pipeline = new FramePipeline(async () => undefined, 3, (count) => counts.push(count));
    for (let i = 0; i < 5; i += 1) await pipeline.add(Promise.resolve(bytes(i)));
    await pipeline.drain();
    assert.deepEqual(counts, [1, 2, 3, 4, 5]);
});

test('FramePipeline stops after a picture could not be encoded and says so on the next add and on drain', async () => {
    const sent: number[] = [];
    const pipeline = new FramePipeline(async (data) => { sent.push(data[0]); }, 4);
    await pipeline.add(Promise.resolve(bytes(1)));
    await pipeline.add(Promise.reject(new Error('encode failed')));
    await pipeline.add(Promise.resolve(bytes(3))).catch(() => undefined);
    await assert.rejects(() => pipeline.drain(), /encode failed/);
    await assert.rejects(() => pipeline.add(Promise.resolve(bytes(4))), /encode failed/);
    assert.deepEqual(sent, [1], 'nothing after the failed picture is sent');
});

test('FramePipeline stops after a send failed', async () => {
    const sent: number[] = [];
    const pipeline = new FramePipeline(async (data) => {
        if (data[0] === 2) throw new Error('disk full');
        sent.push(data[0]);
    }, 4);
    await pipeline.add(Promise.resolve(bytes(1)));
    await pipeline.add(Promise.resolve(bytes(2)));
    await pipeline.add(Promise.resolve(bytes(3))).catch(() => undefined);
    await assert.rejects(() => pipeline.drain(), /disk full/);
    assert.deepEqual(sent, [1]);
    assert.equal(pipeline.sent, 1);
});

test('FramePipeline with nothing added drains at once', async () => {
    const pipeline = new FramePipeline(async () => undefined, 4);
    await pipeline.drain();
    assert.equal(pipeline.sent, 0);
});
