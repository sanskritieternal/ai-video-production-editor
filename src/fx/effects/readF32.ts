import { readFileSync } from 'node:fs';

/** Copy of the exact bytes as floats: a file read can sit inside a pooled buffer (nonzero byteOffset). */
export const f32FromBuffer = (b: Uint8Array): Float32Array =>
  new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);

export const readF32File = (path: string): Float32Array => f32FromBuffer(readFileSync(path));
