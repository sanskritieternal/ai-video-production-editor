'use strict';

// Audit E-025: lower the background sound (music, ambience, effects) under the voices when a video is exported from the clips.
// A voice is an audio clip that carries word times or speech runs, or whose maker is a voice maker. Everything else on an audio
// track is background. The dip is a volume curve worked out from the voice times, so the same project always gives the same sound
// (no level meter, no guessing): `amountDb` lower while a voice speaks, `attack` seconds to go down before it, `release` after it.
// Pure code, no file or ffmpeg call, so it runs under node's test runner.

const DEFAULT_DUCK = Object.freeze({ amountDb: 10, attack: 0.15, release: 0.4 });

const VOICE_MAKER = /\b(voice|voiceover|narrat|speech|tts|dub|dialog|elevenlabs|edge)/i;

const finite = (value) => Number.isFinite(Number(value));
const fmt = (value) => Number(value).toFixed(4).replace(/\.?0+$/, '') || '0';

/** 'voice' for narration and dialogue clips, 'background' for any other audio clip, null for a clip that is not audio. */
const audioRoleOf = (mediaItem) => {
    if (!mediaItem || mediaItem.type !== 'audio') return null;
    if ((Array.isArray(mediaItem.wordTimings) && mediaItem.wordTimings.length > 0) || (Array.isArray(mediaItem.speechRuns) && mediaItem.speechRuns.length > 0)) return 'voice';
    if (typeof mediaItem.generatedBy === 'string' && VOICE_MAKER.test(mediaItem.generatedBy)) return 'voice';
    return 'background';
};

/** Timeline seconds where a voice clip is heard: its speech runs when it has them, else the whole clip. */
const voiceWindowsOf = (entry) => {
    const start = Number(entry.start);
    const end = Number(entry.end);
    if (!finite(start) || !finite(end) || end <= start) return [];
    const speed = Math.max(0.05, Number(entry.speed) || 1);
    const sourceIn = Number(entry.sourceIn) || 0;
    const runs = Array.isArray(entry.speechRuns) ? entry.speechRuns : [];
    const windows = runs
        .filter((run) => finite(run?.start) && finite(run?.end) && Number(run.end) > Number(run.start))
        .map((run) => ({ start: start + (Number(run.start) - sourceIn) / speed, end: start + (Number(run.end) - sourceIn) / speed }))
        .map((window) => ({ start: Math.max(start, window.start), end: Math.min(end, window.end) }))
        .filter((window) => window.end > window.start);
    return windows.length ? windows : [{ start, end }];
};

/** Windows closer together than the dip itself share one dip, so the sound does not rise and fall between two lines. */
const mergeVoiceWindows = (windows, gap) => {
    const sorted = windows.filter((w) => finite(w.start) && finite(w.end) && w.end > w.start).sort((a, b) => a.start - b.start);
    const merged = [];
    for (const window of sorted) {
        const last = merged[merged.length - 1];
        if (last && window.start - last.end < gap) last.end = Math.max(last.end, window.end);
        else merged.push({ start: window.start, end: window.end });
    }
    return merged;
};

/**
 * The volume expression (ffmpeg `volume` filter, eval=frame) for a background clip that starts at `clipStart` on the timeline,
 * or null when no voice reaches it. `t` is the clip's own time, so timeline time is t + clipStart.
 */
const buildDuckExpression = ({ windows, clipStart, clipEnd, amountDb = DEFAULT_DUCK.amountDb, attack = DEFAULT_DUCK.attack, release = DEFAULT_DUCK.release }) => {
    const att = Math.max(0.01, Number(attack) || DEFAULT_DUCK.attack);
    const rel = Math.max(0.01, Number(release) || DEFAULT_DUCK.release);
    const db = Math.min(40, Math.max(0, Number(amountDb) || 0));
    if (db <= 0) return null;
    const merged = mergeVoiceWindows(windows || [], att + rel)
        .filter((window) => window.end + rel > clipStart && window.start - att < clipEnd);
    if (!merged.length) return null;
    const drop = 1 - Math.pow(10, -db / 20);
    const T = `(t+${fmt(clipStart)})`;
    const dips = merged.map((w) => `max(0,min(1,min((${T}-${fmt(w.start - att)})/${fmt(att)},(${fmt(w.end + rel)}-${T})/${fmt(rel)})))`);
    return `1-${fmt(drop)}*(${dips.join('+')})`;
};

/**
 * Adds `duckExpr` to the background entries of a mix. Entries: { role, start, end, speed, sourceIn, speechRuns? }.
 * Entries are copied; nothing is changed in place. Without a voice or without background the list comes back as it was.
 */
const applyAutoDuck = (entries, duck) => {
    const list = Array.isArray(entries) ? entries : [];
    if (!duck || !(Number(duck.amountDb) > 0)) return list;
    const windows = list.filter((entry) => entry.role === 'voice').flatMap(voiceWindowsOf);
    if (!windows.length) return list;
    return list.map((entry) => {
        if (entry.role !== 'background') return entry;
        const duckExpr = buildDuckExpression({ windows, clipStart: Number(entry.start), clipEnd: Number(entry.end), ...duck });
        return duckExpr ? { ...entry, duckExpr } : entry;
    });
};

module.exports = { DEFAULT_DUCK, VOICE_MAKER, audioRoleOf, voiceWindowsOf, mergeVoiceWindows, buildDuckExpression, applyAutoDuck };
