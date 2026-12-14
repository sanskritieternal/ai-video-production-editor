/**
 * Render cache speed (plan 89, APP-892): turns a picture into a JPEG off the main thread. `canvas.toBlob` is queued behind the page's
 * idle time and took about a second a frame while the page was busy; here the same encoder (same quality, same pixels) runs on
 * its own thread. The picture arrives as an ImageBitmap (a copy of the canvas made when it was sent) and leaves as an ArrayBuffer.
 */
export type JpegJob = { id: number; bitmap: ImageBitmap; quality: number };
export type JpegDone = { id: number; buffer?: ArrayBuffer; error?: string };

const scope = self as unknown as {
    onmessage: ((event: MessageEvent<JpegJob>) => void) | null;
    postMessage: (message: JpegDone, transfer?: Transferable[]) => void;
};

scope.onmessage = async (event) => {
    const { id, bitmap, quality } = event.data;
    try {
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext('2d');
        if (!context) throw new Error('No drawing surface in the worker.');
        context.drawImage(bitmap, 0, 0);
        bitmap.close();
        const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
        const buffer = await blob.arrayBuffer();
        scope.postMessage({ id, buffer }, [buffer]);
    } catch (error) {
        try { bitmap.close(); } catch { /* already closed */ }
        scope.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
    }
};
