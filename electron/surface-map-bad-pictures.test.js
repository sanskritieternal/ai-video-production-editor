const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { createCanvas } = require('@napi-rs/canvas');

/**
 * APP-231. The surface map hands the picture the user chose as a depth guide to the canvas module. That module never finishes for some files that are
 * not pictures (a 4-byte file, seen 2026-12-02) and crashes the whole process (an access violation, status 3221225477 on Windows, a segmentation fault
 * elsewhere) for a PNG, JPEG or WebP that is cut short, such as an interrupted download. Each case runs in its own process, so a crash fails the test
 * instead of killing the test runner. Every bad file must come back as an error that says what is wrong, within a few seconds.
 */

const RUNTIME = path.join(__dirname, 'surface-map-runtime.js');
const draw = () => {
  const canvas = createCanvas(40, 30);
  const context = canvas.getContext('2d');
  const data = context.createImageData(40, 30);
  for (let y = 0; y < 30; y += 1) for (let x = 0; x < 40; x += 1) { const i = (y * 40 + x) * 4; const v = Math.round(((x + y) / 68) * 255); data.data[i] = v; data.data[i + 1] = v; data.data[i + 2] = v; data.data[i + 3] = 255; }
  context.putImageData(data, 0, 0);
  return canvas;
};
const PICTURES = (() => { const canvas = draw(); return { png: canvas.toBuffer('image/png'), jpeg: canvas.toBuffer('image/jpeg'), webp: canvas.toBuffer('image/webp') }; })();

const dirs = [];
test.after(() => { for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true }); });

/** Runs one normal-map job in a child process. Returns { status, signal, ms, result } where result is { ok } or { error }. */
const runInChild = (bytes, mimeType = 'image/png') => {
  const projectPath = fs.mkdtempSync(path.join(os.tmpdir(), 'surface-map-bad-'));
  dirs.push(projectPath);
  const script = `
    const { runSurfaceMapProcess } = require(${JSON.stringify(RUNTIME)});
    const started = Date.now();
    const cpu = process.cpuUsage();
    runSurfaceMapProcess({ projectPath: ${JSON.stringify(projectPath)}, source: { base64: process.env.PIC, mimeType: ${JSON.stringify(mimeType)}, name: 'guide' }, options: { kind: 'normal', engine: 'depth-gradient', normalStrength: 2 } })
      .then((r) => ({ ok: true, outputPath: r.outputPath }), (e) => ({ error: e.message }))
      .then((out) => { console.log(JSON.stringify({ ...out, ms: Date.now() - started, cpuMs: Math.round(Object.values(process.cpuUsage(cpu)).reduce((a, b) => a + b) / 1000) })); process.exit(0); });
  `;
  const run = spawnSync(process.execPath, ['-e', script], { env: { ...process.env, PIC: Buffer.from(bytes).toString('base64') }, encoding: 'utf8', timeout: 20000 });
  let result = null;
  try { result = JSON.parse(String(run.stdout).trim().split('\n').pop()); } catch { /* crashed or timed out: no answer */ }
  return { status: run.status, signal: run.signal, result };
};

const assertRefused = (outcome, label) => {
  assert.equal(outcome.signal, null, `${label}: the process was killed (${outcome.signal})`);
  assert.equal(outcome.status, 0, `${label}: the process crashed or hung (exit status ${outcome.status})`);
  assert.ok(outcome.result && outcome.result.error, `${label}: an error comes back`);
  assert.match(outcome.result.error, /could not be read/, `${label}: ${outcome.result.error}`);
  // Processor time, not clock time: a busy PC made clock limits fail (APP-419). A hang still fails through the process time limit.
  assert.ok(outcome.result.cpuMs < 5000, `${label}: used ${outcome.result.cpuMs} ms of processor time (${outcome.result.ms} ms on the clock)`);
};

for (const [kind, bytes] of Object.entries(PICTURES)) {
  test(`a complete ${kind.toUpperCase()} guide still gives a normal map`, () => {
    const outcome = runInChild(bytes, `image/${kind}`);
    assert.equal(outcome.status, 0);
    assert.ok(outcome.result && outcome.result.ok, JSON.stringify(outcome.result));
    const png = fs.readFileSync(outcome.result.outputPath);
    assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], 'the output is a PNG');
  });

  test(`a ${kind.toUpperCase()} guide that is cut short is refused with a message, not a crash`, () => {
    const full = bytes.length;
    for (const length of [8, 12, 20, 28, 33, 60, Math.floor(full / 2), full - 13, full - 5, full - 1]) {
      if (length <= 0 || length >= full) continue;
      assertRefused(runInChild(bytes.subarray(0, length), `image/${kind}`), `${kind} cut at ${length} of ${full}`);
    }
  });
}

test('a file that is not a picture is refused with a message, not a wait for ever', () => {
  const cases = {
    'four bytes': Buffer.from([1, 2, 3, 4]),
    'a text file': Buffer.from('this is not a picture at all'),
    'the start of an MP4 video': Buffer.from('000000186674797069736f6d0000020069736f6d', 'hex'),
    'one byte': Buffer.from([0x89]),
    'a PNG signature and nothing else': Buffer.from('89504e470d0a1a0a', 'hex'),
  };
  for (const [label, bytes] of Object.entries(cases)) assertRefused(runInChild(bytes), label);
});

test('a PNG with a damaged picture chunk is refused (a damaged note chunk is covered in picture-check.test.js)', () => {
  const png = Buffer.from(PICTURES.png);
  // A PNG chunk is 4 bytes of length, 4 of type, the data, 4 of check value. Flip a byte inside the first IDAT chunk's data.
  let position = 8; let idat = -1;
  while (position + 12 <= png.length) { const length = png.readUInt32BE(position); if (png.toString('latin1', position + 4, position + 8) === 'IDAT') { idat = position; break; } position += 12 + length; }
  assert.ok(idat > 0, 'the test picture has an IDAT chunk');
  const damaged = Buffer.from(png); damaged[idat + 10] ^= 0xff;
  assertRefused(runInChild(damaged), 'a PNG with a flipped byte in its picture data');
});
