/**
 * Render cache speed (plan 89, APP-892): the pure part of the frame pipeline.
 *
 * Turning a canvas into a JPEG and handing it to the main process takes about as long as drawing the frame. The runner starts the
 * encoding of a frame and goes on with the next one; this class takes the pictures that are still being encoded and sends them on
 * one by one, in the order they were added. It holds back the caller only when too many pictures wait to be sent.
 *
 * No React, no DOM: runs under node's test runner.
 */
export class FramePipeline {
    private readonly send: (data: Uint8Array) => Promise<void>;
    private readonly depth: number;
    private chain: Promise<void> = Promise.resolve();
    private pending: Array<Promise<void>> = [];
    private failure: Error | null = null;
    private sentCount = 0;
    private readonly onSent?: (sent: number) => void;

    constructor(send: (data: Uint8Array) => Promise<void>, depth: number, onSent?: (sent: number) => void) {
        this.send = send;
        this.depth = Math.max(1, Math.floor(depth));
        this.onSent = onSent;
    }

    get sent(): number { return this.sentCount; }

    /**
     * Adds a picture that is being encoded. It is sent once every earlier picture has been sent. Resolves when fewer than `depth`
     * pictures are waiting; rejects once a picture could not be encoded or sent (nothing after it is sent).
     */
    async add(encoded: Promise<Uint8Array>): Promise<void> {
        if (this.failure) throw this.failure;
        // The chain reports a failed encoding; this keeps it from also showing up as an unhandled rejection.
        encoded.catch(() => undefined);
        const step = this.chain.then(async () => {
            if (this.failure) return;
            try {
                await this.send(await encoded);
                this.sentCount += 1;
                this.onSent?.(this.sentCount);
            } catch (error) {
                this.failure = error instanceof Error ? error : new Error(String(error));
            }
        });
        this.chain = step;
        this.pending.push(step);
        while (this.pending.length >= this.depth) await this.pending.shift();
        if (this.failure) throw this.failure;
    }

    /** Resolves once every added picture has been sent. Rejects when one failed. */
    async drain(): Promise<void> {
        await this.chain;
        if (this.failure) throw this.failure;
    }
}
