const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { createCanvas } = require('@napi-rs/canvas');

/**
 * APP-231, the promo export. It decodes the pictures a user adds with the same canvas decoder as the surface map, and that decoder crashes the whole
 * process for a picture that is cut short and never finishes for some files that are not pictures. Each case runs renderPromo in its own process: the
 * export must stop with a message that names the picture, before anything is rendered.
 */

const RENDER = path.join(__dirname, 'promo-render.js');
const canvas = createCanvas(40, 30);
canvas.getContext('2d').fillRect(0, 0, 40, 30);
const PICTURES = { png: canvas.toBuffer('image/png'), jpeg: canvas.toBuffer('image/jpeg'), webp: canvas.toBuffer('image/webp') };
const TEMPLATE = {
  id: 't', name: 'T', category: 'ecommerce', aspect: '9:16', durationSec: 2, background: '#102030', fields: [],
  scenes: [{ start: 0, end: 2, layers: [{ kind: 'shape', x: 0, y: 40, w: 100, h: 20, color: '#FF3366' }] }],
};

const dirs = [];
test.after(() => { for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true }); });

const exportWith = (bytes) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-bad-'));
  dirs.push(dir);
  const script = `
    const { renderPromo } = require(${JSON.stringify(RENDER)});
    const started = Date.now();
    const cpu = process.cpuUsage();
    renderPromo({ template: ${JSON.stringify(TEMPLATE)}, values: {}, images: { logo: Buffer.from(process.env.PIC, 'base64') }, outPath: ${JSON.stringify(path.join(dir, 'p.mp4'))} })
      .then(() => ({ ok: true }), (e) => ({ error: e.message }))
      .then((out) => { console.log(JSON.stringify({ ...out, ms: Date.now() - started, cpuMs: Math.round(Object.values(process.cpuUsage(cpu)).reduce((a, b) => a + b) / 1000) })); process.exit(0); });
  `;
  const run = spawnSync(process.execPath, ['-e', script], { env: { ...process.env, PIC: Buffer.from(bytes).toString('base64') }, encoding: 'utf8', timeout: 30000 });
  let result = null;
  try { result = JSON.parse(String(run.stdout).trim().split('\n').pop()); } catch { /* crashed or hung */ }
  return { status: run.status, signal: run.signal, result, dir };
};

const assertRefused = (outcome, label) => {
  assert.equal(outcome.signal, null, `${label}: the process was killed (${outcome.signal})`);
  assert.equal(outcome.status, 0, `${label}: the process crashed or hung (exit status ${outcome.status})`);
  assert.ok(outcome.result && outcome.result.error, `${label}: an error comes back`);
  assert.match(outcome.result.error, /The picture for "logo" could not be read/, `${label}: ${outcome.result.error}`);
  // Processor time, not clock time: a busy PC made clock limits fail (APP-419). A hang still fails through the process time limit.
  assert.ok(outcome.result.cpuMs < 5000, `${label}: used ${outcome.result.cpuMs} ms of processor time (${outcome.result.ms} ms on the clock)`);
  assert.ok(!fs.existsSync(path.join(outcome.dir, 'p.mp4')), `${label}: nothing was rendered`);
};

test('a promo picture that is cut short or is not a picture stops the export with a message that names it', () => {
  const cases = {
    'a PNG cut short': PICTURES.png.subarray(0, 28),
    'a JPEG cut short': PICTURES.jpeg.subarray(0, Math.floor(PICTURES.jpeg.length / 2)),
    'a WebP cut short': PICTURES.webp.subarray(0, Math.floor(PICTURES.webp.length / 2)),
    'four bytes': Buffer.from([1, 2, 3, 4]),
    'a text file': Buffer.from('this is not a picture at all'),
  };
  for (const [label, bytes] of Object.entries(cases)) assertRefused(exportWith(bytes), label);
});
