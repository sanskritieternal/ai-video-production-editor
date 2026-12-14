'use strict';

// Audit E-012: which graphics-card encoders really work on this PC.
// The bundled ffmpeg lists every encoder it was built with, whether or not the PC has the card: NVENC, AMD AMF and Intel Quick Sync
// are all listed on every Windows PC. Choosing one from the list alone sent the export to a card that is not there, and the export
// then ran twice (the failed try, then the CPU). So a hardware encoder is tried once on a tiny picture and the answer is kept
// for the rest of the session. Pure apart from the one injected runner, so it runs under node's test runner.

const { spawn } = require('child_process');

/** The hardware encoders on offer, per output codec, in the order "Automatic" tries them (Apple's own chip is handled by the caller). */
const HARDWARE_FAMILIES = Object.freeze([
    { id: 'nvenc', label: 'NVIDIA', encoders: { h264: 'h264_nvenc', hevc: 'hevc_nvenc' } },
    { id: 'amf', label: 'AMD', encoders: { h264: 'h264_amf', hevc: 'hevc_amf' } },
    { id: 'qsv', label: 'Intel Quick Sync', encoders: { h264: 'h264_qsv', hevc: 'hevc_qsv' } },
]);

const FAMILY_BY_ID = new Map(HARDWARE_FAMILIES.map((family) => [family.id, family]));
const HARDWARE_PREFERENCES = ['auto', 'videotoolbox', ...HARDWARE_FAMILIES.map((family) => family.id), 'off'];

/** One tiny black picture, three frames: enough for an encoder to open or refuse (AMF refuses a picture under 128 pixels). */
const PROBE_ARGS = (encoder) => ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=256x256:r=30:d=0.2',
    '-frames:v', '3', '-c:v', encoder, '-pix_fmt', 'yuv420p', '-f', 'null', '-'];

const runProbe = (ffmpegPath, encoder, timeoutMs = 15000) => new Promise((resolve) => {
    let finished = false;
    const done = (ok) => { if (!finished) { finished = true; resolve(ok); } };
    let child;
    try {
        child = spawn(ffmpegPath, PROBE_ARGS(encoder), { windowsHide: true, stdio: ['ignore', 'ignore', 'ignore'] });
    } catch {
        done(false);
        return;
    }
    const timer = setTimeout(() => { try { child.kill(); } catch { /* already gone */ } done(false); }, timeoutMs);
    child.on('error', () => { clearTimeout(timer); done(false); });
    child.on('close', (code) => { clearTimeout(timer); done(code === 0); });
});

const probeCache = new Map();

/** True when `encoder` produced frames on this PC. One try per encoder and ffmpeg per session. `run` is injected by tests. */
const probeEncoder = (ffmpegPath, encoder, run = runProbe) => {
    const key = `${ffmpegPath}|${encoder}`;
    if (!probeCache.has(key)) probeCache.set(key, Promise.resolve(run(ffmpegPath, encoder)).then(Boolean, () => false));
    return probeCache.get(key);
};

const clearProbeCache = () => probeCache.clear();

/**
 * Picks the hardware encoder for `codec` ('h264' | 'hevc').
 * `compiled` is the set of encoder names ffmpeg lists; `works(name)` answers whether that encoder runs on this PC.
 * preference: 'auto' tries every family in order; 'nvenc' | 'amf' | 'qsv' tries only that one. `exclude` lists families to leave out.
 * Returns { name, family, label } or { name: null, reason } when none can be used.
 */
const chooseHardwareEncoder = async ({ codec, preference, compiled, works, exclude = [] }) => {
    const wanted = (preference === 'auto' ? HARDWARE_FAMILIES : [FAMILY_BY_ID.get(preference)].filter(Boolean)).filter((family) => !exclude.includes(family.id));
    const kind = codec === 'hevc' ? 'HEVC' : 'H.264';
    for (const family of wanted) {
        const name = family.encoders[codec];
        if (!name || !compiled.has(name)) continue;
        if (await works(name)) return { name, family: family.id, label: `${family.label} ${kind}` };
    }
    if (preference === 'auto') return { name: null, reason: null };
    const family = FAMILY_BY_ID.get(preference);
    return { name: null, reason: family ? `${family.label} ${kind} is not available on this PC.` : null };
};

module.exports = { HARDWARE_FAMILIES, HARDWARE_PREFERENCES, probeEncoder, clearProbeCache, chooseHardwareEncoder, runProbe };
