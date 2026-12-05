import test from 'node:test';
import assert from 'node:assert/strict';
import { applyColorKeyToImageData, isUsableColorKey } from './colorKey.ts';
import { applyCubeLutToImageData, parseCubeLut } from './lut.ts';

// A .cube table lists red changing fastest. This one swaps red and blue.
const SWAP = 'LUT_3D_SIZE 2\n0 0 0\n0 0 1\n0 1 0\n0 1 1\n1 0 0\n1 0 1\n1 1 0\n1 1 1\n';
const pixels = (...rgb: number[][]) => ({ data: Uint8ClampedArray.from(rgb.flatMap((p) => [...p, 255])) }) as unknown as ImageData;

test('the preview reads a .cube table in the same order as the export (red changes fastest)', () => {
  const image = pixels([255, 0, 0], [0, 0, 255], [0, 255, 0], [255, 255, 0]);
  applyCubeLutToImageData(image, parseCubeLut(SWAP), 1);
  assert.deepEqual([...image.data], [0, 0, 255, 255, 255, 0, 0, 255, 0, 255, 0, 255, 0, 255, 255, 255]);
});

test('the preview makes the key colour transparent and leaves other colours alone', () => {
  const image = pixels([0, 255, 0], [10, 245, 8], [255, 0, 0]);
  applyColorKeyToImageData(image, { color: '#00ff00', tolerance: 0.35 });
  assert.deepEqual([image.data[3], image.data[7], image.data[11]], [0, 0, 255]);
  assert.equal(isUsableColorKey({ color: 'green', tolerance: 0.3 }), false);
  assert.equal(isUsableColorKey(undefined), false);
});
