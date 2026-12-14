/**
 * Render cache speed (plan 89, APP-892): the page side of the JPEG worker (src/playback/renderJpegWorker.ts).
 * Falls back to `canvas.toBlob` (the old way, same quality) when workers or ImageBitmap are not available or the worker fails.
 */
import type { JpegDone } from './renderJpegWorker.ts';

export const RENDER_JPEG_QUALITY = 0.92;

export const canvasToJpeg = (canvas: HTMLCanvasElement) => new Promise<Uint8Array>((resolve, reject) => {
    try {
        canvas.toBlob((blob) => {
            if (!blob) { reject(new Error('The picture of a frame could not be read.')); return; }
            blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)), reject);
        }, 'image/jpeg', RENDER_JPEG_QUALITY);
    } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
    }
});

export type JpegEncoder = {
    /** Copies the canvas when called and encodes the copy; the canvas can be drawn on again at once. */
    encode: (canvas: HTMLCanvasElement) => Promise<Uint8Array>;
    /** Tries the worker with a tiny picture; when it does not work, every later `encode` uses `toBlob` instead. */
    ready: () => Promise<void>;
    dispose: () => void;
};

export function createJpegEncoder(workerCount = 2): JpegEncoder {
    const workers: Worker[] = [];
    const waiting = new Map<number, { resolve: (data: Uint8Array) => void; reject: (error: Error) => void }>();
    let nextId = 0;
    let broken = typeof Worker === 'undefined' || typeof createImageBitmap === 'undefined';
    const fail = (message: string) => {
        broken = true;
        waiting.forEach((entry) => entry.reject(new Error(message)));
        waiting.clear();
    };
    if (!broken) {
        try {
            for (let index = 0; index < Math.max(1, workerCount); index += 1) {
                const worker = new Worker(new URL('./renderJpegWorker.ts', import.meta.url), { type: 'module' });
                worker.onmessage = (event: MessageEvent<JpegDone>) => {
                    const entry = waiting.get(event.data.id);
                    if (!entry) return;
                    waiting.delete(event.data.id);
                    if (event.data.buffer) entry.resolve(new Uint8Array(event.data.buffer));
                    else entry.reject(new Error(event.data.error || 'The picture of a frame could not be encoded.'));
                };
                worker.onerror = () => fail('The picture worker stopped.');
                workers.push(worker);
            }
        } catch {
            broken = true;
        }
    }
    // No fallback after a failure here: by then the canvas may already show the next frame, and a wrong picture is worse than an error.
    const encode = async (canvas: HTMLCanvasElement): Promise<Uint8Array> => {
        if (broken || workers.length === 0) return canvasToJpeg(canvas);
        const bitmap = await createImageBitmap(canvas);
        const id = nextId;
        nextId += 1;
        return new Promise<Uint8Array>((resolve, reject) => {
            waiting.set(id, { resolve, reject });
            workers[id % workers.length].postMessage({ id, bitmap, quality: RENDER_JPEG_QUALITY }, [bitmap]);
        });
    };
    return {
        encode,
        ready: async () => {
            if (broken || workers.length === 0) return;
            try {
                const probe = document.createElement('canvas');
                probe.width = 4;
                probe.height = 4;
                probe.getContext('2d')?.fillRect(0, 0, 4, 4);
                const data = await Promise.race([
                    encode(probe),
                    new Promise<Uint8Array>((_resolve, reject) => { window.setTimeout(() => reject(new Error('The picture worker did not answer.')), 5000); }),
                ]);
                if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) throw new Error('The picture worker returned no JPEG.');
            } catch {
                broken = true;
            }
        },
        dispose: () => {
            workers.forEach((worker) => worker.terminate());
            workers.length = 0;
            fail('The picture worker was closed.');
        },
    };
}
