// Speaks a line of script: directives become real silence, a long text is spoken in pieces cut at sentence ends and
// joined into one clip, and a piece the voice has already said (same text, voice and settings) is not asked for again.
// A line without directives that fits the engine's limit is spoken in one call and returned exactly as before.
// The engine, the audio decoder and the memory are passed in, so this runs under node's test runner; the app's own
// wiring is in voiceScripted.ts.
import type { MediaItem } from '../types.ts';
import type { VoiceSettings } from './voiceStudio.ts';
import { applyPronunciations, hasScopedEntries, pronunciationContext, type PronunciationEntry } from './voicePronunciation.ts';
import { joinParts, silenceWav, type JoinPart } from './voiceJoin.ts';
import { partKey, type ClipCache } from './voiceLineCache.ts';
import { hasSpokenWords, mapOutsideCues, planScript, remapToShown, withoutCues, type PlanPart, type ScriptPlan, type SpeechPiece } from './voiceScript.ts';
import { encodeWav16 } from './voiceSample.ts';
import { analyzeSpeechRuns } from './voiceSpeechMap.ts';
import { acceptsCues, withDelivery } from './voiceMood.ts';
import { effectiveTuning, tuningKey } from './elevenLabsSettings.ts';
import type { TimedWord } from './voiceTiming.ts';

export type SpeakDeps = {
  /** One call to the engine: the text exactly as the voice should read it. */
  synth: (text: string, settings: VoiceSettings) => Promise<MediaItem>;
  /** The samples of a clip the engine made (needed only when a line is joined from several pieces). */
  decode: (item: MediaItem) => Promise<{ samples: Float32Array; rate: number }>;
  toUrl: (bytes: Uint8Array, mimeType: string) => string;
  cache: ClipCache<MediaItem>;
  /** What the voices said in an earlier session (voiceLineStore.ts): a piece kept there is not asked of the engine again. */
  store?: {
    has: (key: string) => boolean;
    restore: (key: string) => Promise<MediaItem | undefined>;
    save: (key: string, item: MediaItem) => unknown;
  };
  /** The longest text one engine call takes with these settings (0 = no limit). */
  maxCharsFor: (settings: VoiceSettings) => number;
  /** Tells servers apart that share voice names (the custom server's address and model). */
  serverKey?: (settings: VoiceSettings) => string;
};

export type SpeakStats = { calls: number; reused: number };

export type SpeakOptions = {
  /** The Voice page's pronunciation list; applied to what the voice reads, never to the shown text. */
  pronunciations?: PronunciationEntry[];
  /** "New take": a higher number asks for a fresh recording even where the memory has one. */
  take?: number;
  /** false = never read from or write to the memory. */
  useCache?: boolean;
  onStats?: (stats: SpeakStats) => void;
};

const round = (value: number) => Math.round(value * 1000) / 1000;

export const createSpeaker = (deps: SpeakDeps) => {
  const inflight = new Map<string, Promise<MediaItem>>();
  const newId = () => `voice-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const spokenFor = (text: string, settings: VoiceSettings, options: SpeakOptions) => {
    const list = options.pronunciations || [];
    // Only a list with entries for one language or voice needs to know which voice reads this piece, and in which language (the words only: a
    // sound cue is English whatever the text is). A respelling never reaches into a sound cue.
    const context = hasScopedEntries(list) ? pronunciationContext(settings.voice, withoutCues(text)) : undefined;
    return mapOutsideCues(text, (part) => applyPronunciations(part, list, context));
  };
  const keyFor = (text: string, settings: VoiceSettings, options: SpeakOptions) => partKey({
    engine: settings.engine, voice: settings.voice, rate: settings.rate, pitch: settings.pitch, volume: settings.volume,
    text, take: options.take, server: deps.serverKey?.(settings),
    expression: settings.expression ? [settings.expression.rate, settings.expression.stability, settings.expression.style].join('|') : undefined,
    model: settings.engine === 'elevenlabs' ? settings.model : undefined,
    style: settings.engine === 'gemini' || settings.engine === 'elevenlabs' ? settings.style : undefined,
    // What the user set for an ElevenLabs voice on the page: another setting is another recording.
    tuning: settings.engine === 'elevenlabs' ? tuningKey(effectiveTuning(settings)) || undefined : undefined,
  });
  // A voice that acts on sound cues (Eleven v3 and later) is sent "[laughs]" where it stands; every other voice never sees it.
  const planFor = (text: string, settings: VoiceSettings): ScriptPlan => planScript(text, { maxChars: deps.maxCharsFor(settings), soundCues: acceptsCues(settings) });

  /** How many calls to the engine speaking this line needs (0 when every piece is already in the memory). */
  const pendingCalls = (text: string, voice: VoiceSettings, options: SpeakOptions = {}): number => {
    const missing = new Set<string>();
    const plan = planFor(text, voice);
    // A mood or speed in the line changes the voice's speed, pitch and volume, so it is a different recording in the memory.
    const settings = withDelivery(voice, plan.delivery);
    for (const part of plan.parts) {
      if (part.kind !== 'speech' || !hasSpokenWords(part.text)) continue;
      const key = keyFor(spokenFor(part.text, settings, options), settings, options);
      if (options.useCache === false || !(deps.cache.has(key) || deps.store?.has(key))) missing.add(key);
    }
    return missing.size;
  };

  const speakPart = async (text: string, settings: VoiceSettings, options: SpeakOptions, stats: SpeakStats): Promise<{ item: MediaItem; fromMemory: boolean }> => {
    const spoken = spokenFor(text, settings, options);
    const key = keyFor(spoken, settings, options);
    const useCache = options.useCache !== false;
    if (useCache) {
      const hit = deps.cache.get(key);
      if (hit) { stats.reused += 1; return { item: hit, fromMemory: true }; }
    }
    let job = useCache ? inflight.get(key) : undefined;
    const shared = Boolean(job);
    let remembered = false;
    if (!job) {
      job = (async () => {
        // A piece an earlier session kept comes back from there; one that is gone or damaged is asked of the engine as usual.
        if (useCache && deps.store?.has(key)) {
          const back = await deps.store.restore(key).catch(() => undefined);
          if (back) { remembered = true; return back; }
        }
        return deps.synth(spoken, settings);
      })().finally(() => { inflight.delete(key); });
      if (useCache) inflight.set(key, job);
    }
    const item = await job;
    // Two identical lines asked for at the same moment share one call.
    if (shared) { stats.reused += 1; return { item, fromMemory: true }; }
    if (remembered) { stats.reused += 1; deps.cache.set(key, item); return { item, fromMemory: true }; }
    stats.calls += 1;
    if (useCache) {
      deps.cache.set(key, item);
      // Kept for the next session too (never waited for, and a fault in keeping it never reaches the line).
      try { void Promise.resolve(deps.store?.save(key, item)).catch(() => undefined); } catch { /* the line is spoken either way */ }
    }
    return { item, fromMemory: false };
  };

  /**
   * A clip whose voice gave no word times gets the stretches where it speaks, found in its sound (free; nothing is sent anywhere), so
   * captions follow the speech and not the silence around it. A clip that cannot be read, or has no speech in it, is returned as it is.
   */
  const withSpeechRuns = async (item: MediaItem): Promise<MediaItem> => {
    if (item.wordTimings?.length || item.speechRuns?.length) return item;
    try {
      const decoded = await deps.decode(item);
      const runs = analyzeSpeechRuns(decoded.samples, decoded.rate);
      return runs.length ? { ...item, speechRuns: runs } : item;
    } catch {
      return item;
    }
  };

  const silenceItem = (seconds: number): MediaItem => ({
    id: newId(),
    name: `pause_${round(seconds)}s.wav`,
    type: 'audio',
    url: deps.toUrl(silenceWav(seconds), 'audio/wav'),
    source: 'generated',
    generatedBy: 'Silence',
    prompt: '',
    duration: seconds,
  });

  /** Speaks one line (directives and all) and returns one clip. Its `prompt` is the line as captions show it. */
  const speak = async (text: string, voice: VoiceSettings, options: SpeakOptions = {}): Promise<MediaItem> => {
    const plan = planFor(text, voice);
    // A [mood: …] or [speed: …] in the line sets how all of it is said, for the engines that have speed, pitch and volume.
    const settings = withDelivery(voice, plan.delivery);
    const stats: SpeakStats = { calls: 0, reused: 0 };
    const finish = (item: MediaItem) => { options.onStats?.(stats); return item; };
    if (!plan.speechParts) {
      if (!(plan.pauseSeconds > 0)) throw new Error('There is no text to speak.');
      return finish(silenceItem(plan.pauseSeconds));
    }
    const pieceOf = (part: Extract<PlanPart, { kind: 'speech' }>) => plan.pieces[part.piece] as SpeechPiece;

    if (plan.parts.length === 1) {
      const part = plan.parts[0] as Extract<PlanPart, { kind: 'speech' }>;
      const { item: spoken, fromMemory } = await speakPart(part.text, settings, options, stats);
      const item = await withSpeechRuns(spoken);
      const out: MediaItem = { ...item, ...(fromMemory ? { id: newId() } : {}), prompt: plan.shown };
      const piece = pieceOf(part);
      if (item.wordTimings?.length && piece.segments.some((segment) => segment.sub)) out.wordTimings = remapToShown(piece, item.wordTimings);
      return finish(out);
    }

    const sequence: JoinPart[] = [];
    let first: MediaItem | undefined;
    for (const part of plan.parts) {
      if (part.kind === 'pause') { sequence.push({ kind: 'silence', seconds: part.seconds }); continue; }
      // A piece that is only a sound cue (a long line cut right after its last word) has nothing to say: the cue is lost, not sent alone.
      if (!hasSpokenWords(part.text)) continue;
      const { item } = await speakPart(part.text, settings, options, stats);
      first = first || item;
      const decoded = await deps.decode(item);
      sequence.push({ kind: 'speech', samples: decoded.samples, rate: decoded.rate, piece: part.piece, words: item.wordTimings });
    }
    const joined = joinParts(sequence);
    const words: TimedWord[] = [];
    plan.pieces.forEach((piece, index) => {
      const pieceWords = joined.pieceWords.get(index);
      if (pieceWords) words.push(...(piece.kind === 'speech' ? remapToShown(piece, pieceWords) : pieceWords));
    });
    const base = (first?.name || 'voice').replace(/\.[a-z0-9]{2,4}$/i, '');
    // A joined clip without word times is analysed once, as a whole: its pauses are silences the captions then step over.
    const timed = joined.timed && words.length > 0;
    const runs = timed ? [] : analyzeSpeechRuns(joined.samples, joined.rate);
    return finish({
      id: newId(),
      name: `${base}.wav`,
      type: 'audio',
      url: deps.toUrl(encodeWav16(joined.samples, joined.rate), 'audio/wav'),
      source: 'generated',
      generatedBy: first?.generatedBy,
      prompt: plan.shown,
      duration: round(joined.seconds),
      ...(timed ? { wordTimings: words, wordTimingSource: first?.wordTimingSource || 'edge' } : {}),
      ...(runs.length ? { speechRuns: runs } : {}),
    });
  };

  return { speak, pendingCalls, planFor };
};
