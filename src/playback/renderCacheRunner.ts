/**
 * Render cache, stage 4 (plan 89): draws one section of the timeline frame by frame with the monitor's own drawing code
 * (src/playback/compositor.ts), turns each frame into a JPEG and hands it to the main process, which writes the H.264 file
 * (electron/playback-render.js). Desktop app only.
 *
 * The pure parts (frame times, the queue) are unit tested; the drawing and seeking need real video elements and were
 * checked in the desktop app.
 */
import type { MediaItem, TimelineClip, TimelineTrack } from '../types.ts';
import { createCompositorScratch, drawFrame } from './compositor.ts';
import { FramePipeline } from './renderCachePipeline.ts';
import { createJpegEncoder } from './renderJpegEncoder.ts';
import type { RenderSegment } from './renderSegments.ts';

export type PlaybackCacheRenderApi = {
    start: (payload: { key: string; width: number; height: number; fps: number; seconds: number }) => Promise<{ ok: boolean; id?: string; error?: string }>;
    frame: (id: string, data: Uint8Array) => Promise<{ ok: boolean; frames?: number; error?: string }>;
    finish: (id: string) => Promise<{ ok: boolean; frames?: number; bytes?: number; removed?: string[]; error?: string }>;
    cancel: (id: string) => Promise<{ ok: boolean; cancelled?: boolean }>;
};

export type RenderSceneInput = {
    clips: TimelineClip[];
    tracks: TimelineTrack[];
    media: MediaItem[];
    width: number;
    height: number;
    fps: number;
    /** Size cap of the FX preview while drawing; undefined = default (the same as the monitor at full resolution). */
    fxMaxDimension?: number;
};

const EPS = 1e-6;
/** The page shows the progress of a section; no need to tell it about every frame. */
const PROGRESS_INTERVAL_MS = 200;

/** Time of each frame of a section: the start of the frame, from the section start. */
export function segmentFrameTimes(start: number, end: number, fps: number): number[] {
    const rate = Number.isFinite(fps) && fps > 0 ? fps : 30;
    const count = Math.max(1, Math.ceil((end - start) * rate - EPS));
    return Array.from({ length: count }, (_, index) => start + index / rate);
}

/** The cache file keeps the monitor's size (the text, the guides and the positions depend on it). Even numbers for H.264. */
export function renderSize(width: number, height: number): { width: number; height: number } {
    const even = (n: number) => Math.max(16, Math.round(n) - (Math.round(n) % 2));
    return { width: even(width), height: even(height) };
}

export class RenderCancelled extends Error {
    constructor() { super('Render cancelled.'); this.name = 'RenderCancelled'; }
}

const waitFor = (element: HTMLVideoElement, timeoutMs: number) => new Promise<void>((resolve) => {
    let finished = false;
    // A seek is over at 'seeked'; a late 'canplay' of the seek before must not end the wait for this one.
    const names = element.seeking ? ['seeked', 'error'] : ['seeked', 'loadeddata', 'canplay', 'error'];
    const done = () => {
        if (finished) return;
        finished = true;
        window.clearTimeout(timer);
        names.forEach((name) => element.removeEventListener(name, done));
        resolve();
    };
    const timer = window.setTimeout(done, timeoutMs);
    names.forEach((name) => element.addEventListener(name, done));
});

const loadElements = async (media: MediaItem[]) => {
    const elements = new Map<string, HTMLVideoElement | HTMLImageElement>();
    const waits: Array<Promise<void>> = [];
    for (const item of media) {
        if (item.type === 'video') {
            const video = document.createElement('video');
            video.crossOrigin = 'anonymous';
            video.muted = true;
            video.preload = 'auto';
            video.playsInline = true;
            video.src = item.url;
            elements.set(item.id, video);
            waits.push(video.readyState >= 2 ? Promise.resolve() : waitFor(video, 15000));
        } else if (item.type === 'image') {
            const image = new Image();
            image.crossOrigin = 'anonymous';
            image.src = item.url;
            elements.set(item.id, image);
            waits.push(image.decode().catch(() => undefined));
        }
    }
    await Promise.all(waits);
    return elements;
};

export type RenderSectionOptions = {
    api: PlaybackCacheRenderApi;
    segment: RenderSegment;
    scene: RenderSceneInput;
    signal?: AbortSignal;
    onProgress?: (done: number, total: number) => void;
};

/** Renders one section into the cache. Resolves with the file size; rejects with RenderCancelled when the signal fires. */
export async function renderSegmentToCache(options: RenderSectionOptions): Promise<{ bytes: number; frames: number }> {
    const { api, segment, scene, signal, onProgress } = options;
    const { width, height } = renderSize(scene.width, scene.height);
    const times = segmentFrameTimes(segment.start, segment.end, scene.fps);
    const started = await api.start({ key: segment.key, width, height, fps: scene.fps, seconds: segment.end - segment.start });
    if (!started.ok || !started.id) throw new Error(started.error || 'The render could not start.');
    const id = started.id;
    let finished = false;
    // Finished pictures are encoded on other threads and sent on in order while the next frame is drawn (APP-892).
    let lastReport = 0;
    const encoder = createJpegEncoder();
    const pipeline = new FramePipeline(async (data) => {
        const sent = await api.frame(id, data);
        if (!sent.ok) throw new Error(sent.error || 'The frame could not be saved.');
    }, 4, (count) => {
        // Every report redraws the Edit page, which competes with the seeks for the page's thread: report a few times a second.
        const now = performance.now();
        if (count < times.length && now - lastReport < PROGRESS_INTERVAL_MS) return;
        lastReport = now;
        onProgress?.(count, times.length);
    });
    try {
        await encoder.ready();
        const ids = new Set(segment.clipIds);
        const used = new Set(scene.clips.filter((clip) => ids.has(clip.id)).map((clip) => clip.mediaId));
        const elements = await loadElements(scene.media.filter((item) => used.has(item.id)));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const scratch = createCompositorScratch();
        const trackMap = new Map(scene.tracks.map((track) => [track.id, track] as const));
        const trackIndexMap = new Map(scene.tracks.map((track, index) => [track.id, index] as const));
        const mediaMap = new Map(scene.media.map((item) => [item.id, item] as const));
        const videos = Array.from(elements.values()).filter((element): element is HTMLVideoElement => element instanceof HTMLVideoElement);
        for (let index = 0; index < times.length; index += 1) {
            if (signal?.aborted) throw new RenderCancelled();
            const env = { canvas, playhead: times[index], isPlaying: false, clips: scene.clips, trackMap, trackIndexMap, mediaMap, elements, fxMaxDimension: scene.fxMaxDimension, scratch };
            // Drawing starts the seeks; a frame is only right once every video has arrived at its time, so draw again after they have.
            // The first pass only moves the videos (no picture is drawn yet, which for a heavy section is most of the work).
            drawFrame({ ...env, skipPicture: true });
            const arriving = videos.filter((video) => video.seeking || video.readyState < 2);
            if (arriving.length > 0) await Promise.all(arriving.map((video) => waitFor(video, 4000)));
            for (let attempt = 0; attempt < 4; attempt += 1) {
                drawFrame(env);
                const pending = videos.filter((video) => video.seeking || video.readyState < 2);
                if (pending.length === 0) break;
                await Promise.all(pending.map((video) => waitFor(video, 4000)));
            }
            // The canvas is copied when the encoding starts, so the next frame can be drawn on it at once.
            await pipeline.add(encoder.encode(canvas));
        }
        await pipeline.drain();
        if (signal?.aborted) throw new RenderCancelled();
        const done = await api.finish(id);
        finished = true;
        if (!done.ok) throw new Error(done.error || 'The render could not be finished.');
        videos.forEach((video) => { video.removeAttribute('src'); video.load(); });
        return { bytes: done.bytes ?? 0, frames: done.frames ?? times.length };
    } finally {
        // A picture may still be on its way to the main process: let it land (or fail) before the session is closed.
        await pipeline.drain().catch(() => undefined);
        encoder.dispose();
        if (!finished) await api.cancel(id).catch(() => undefined);
    }
}
