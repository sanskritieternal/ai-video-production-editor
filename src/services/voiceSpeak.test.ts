import test from 'node:test';
import assert from 'node:assert/strict';
import type { MediaItem } from '../types.ts';
import type { VoiceSettings } from './voiceStudio.ts';
import { ClipCache } from './voiceLineCache.ts';
import { createSpeaker, type SpeakStats } from './voiceSpeak.ts';

const RATE = 24000;
const SETTINGS: VoiceSettings = { engine: 'edge', voice: 'en-US-AriaNeural', rate: 0, pitch: 0, volume: 0 };
const tone = (seconds: number) => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 220 * i) / RATE));

/** A voice that "speaks" one second per word and times every word. */
const makeSpeaker = (options: { maxChars?: number; timings?: boolean; fail?: (text: string) => Error | null } = {}) => {
  const calls: string[] = [];
  const settingsSeen: VoiceSettings[] = [];
  let counter = 0;
  const speaker = createSpeaker({
    synth: async (text, used) => {
      calls.push(text);
      settingsSeen.push(used);
      const failure = options.fail?.(text);
      if (failure) throw failure;
      counter += 1;
      const words = text.split(/\s+/).filter(Boolean);
      return {
        id: `tts-${counter}`,
        name: `Aria_${counter}.mp3`,
        type: 'audio',
        url: `data:audio/mpeg;base64,${'A'.repeat(40)}${counter}`,
        source: 'generated',
        generatedBy: 'Edge voice en-US-AriaNeural',
        prompt: text,
        duration: words.length,
        ...(options.timings ? { wordTimings: words.map((word, index) => ({ text: word, start: index, end: index + 1 })), wordTimingSource: 'edge' as const } : {}),
      } satisfies MediaItem;
    },
    decode: async (item) => ({ samples: tone(item.duration || 1), rate: RATE }),
    toUrl: (bytes, mime) => `blob:${mime}:${bytes.length}`,
    cache: new ClipCache<MediaItem>(),
    maxCharsFor: () => options.maxChars ?? 0,
  });
  return { speaker, calls, settingsSeen };
};

test('a plain line is one call and comes back as the engine made it', async () => {
  const { speaker, calls } = makeSpeaker();
  const item = await speaker.speak('  Hello world.  ', SETTINGS);
  assert.deepEqual(calls, ['Hello world.']);
  assert.equal(item.id, 'tts-1');
  assert.equal(item.name, 'Aria_1.mp3');
  assert.equal(item.prompt, 'Hello world.');
  assert.ok(item.url.startsWith('data:audio/mpeg'));
});

test('saying the same thing again uses the memory, with a new id each time', async () => {
  const { speaker, calls } = makeSpeaker();
  const seen: SpeakStats[] = [];
  const first = await speaker.speak('Hello world.', SETTINGS, { onStats: (stats) => seen.push(stats) });
  const second = await speaker.speak('Hello world.', SETTINGS, { onStats: (stats) => seen.push(stats) });
  assert.equal(calls.length, 1);
  assert.notEqual(first.id, second.id);
  assert.equal(first.url, second.url);
  assert.deepEqual(seen, [{ calls: 1, reused: 0 }, { calls: 0, reused: 1 }]);
});

test('a change of text, voice, speed or take makes a new call', async () => {
  const { speaker, calls } = makeSpeaker();
  await speaker.speak('Hello world.', SETTINGS);
  await speaker.speak('Hello world!', SETTINGS);
  await speaker.speak('Hello world.', { ...SETTINGS, voice: 'en-US-GuyNeural' });
  await speaker.speak('Hello world.', { ...SETTINGS, rate: 10 });
  await speaker.speak('Hello world.', SETTINGS, { take: 1 });
  assert.equal(calls.length, 5);
  await speaker.speak('Hello world.', SETTINGS, { take: 1 });
  assert.equal(calls.length, 5, 'the new take is in the memory too');
});

test('the pronunciation list changes what the voice reads and what the memory remembers, not the shown text', async () => {
  const { speaker, calls } = makeSpeaker();
  const list = [{ write: 'AI', say: 'A I' }];
  const item = await speaker.speak('AI is here.', SETTINGS, { pronunciations: list });
  assert.deepEqual(calls, ['A I is here.']);
  assert.equal(item.prompt, 'AI is here.');
  await speaker.speak('AI is here.', SETTINGS);
  assert.deepEqual(calls, ['A I is here.', 'AI is here.']);
});

test('the memory can be switched off', async () => {
  const { speaker, calls } = makeSpeaker();
  await speaker.speak('Hello.', SETTINGS, { useCache: false });
  await speaker.speak('Hello.', SETTINGS, { useCache: false });
  assert.equal(calls.length, 2);
});

test('two identical lines asked for at once share one call', async () => {
  const { speaker, calls } = makeSpeaker();
  const [a, b] = await Promise.all([speaker.speak('Same line here.', SETTINGS), speaker.speak('Same line here.', SETTINGS)]);
  assert.equal(calls.length, 1);
  assert.notEqual(a.id, b.id);
});

test('a pause in the middle makes two calls and one clip with real silence between', async () => {
  const { speaker, calls } = makeSpeaker({ timings: true });
  const item = await speaker.speak('Hello there [pause 1s] my friend.', SETTINGS);
  assert.deepEqual(calls, ['Hello there', 'my friend.']);
  assert.ok(item.name.endsWith('.wav'));
  assert.equal(item.prompt, 'Hello there my friend.');
  // 2 s + 2 s of speech (the tone has no quiet ends to trim) + 1 s of silence.
  assert.ok(Math.abs((item.duration || 0) - 5) < 0.01, String(item.duration));
  assert.ok(item.url.startsWith('blob:audio/wav:'));
  const words = item.wordTimings || [];
  assert.deepEqual(words.map((word) => word.text), ['Hello', 'there', 'my', 'friend.']);
  assert.ok(words[2].start >= 2 + 1 - 0.01, `third word starts at ${words[2].start}`);
  assert.equal(item.wordTimingSource, 'edge');
});

test('a pause at the end or the start is silence around one call', async () => {
  const { speaker, calls } = makeSpeaker();
  const tail = await speaker.speak('Goodbye now. [pause 2s]', SETTINGS);
  assert.deepEqual(calls, ['Goodbye now.']);
  assert.ok(Math.abs((tail.duration || 0) - 4) < 0.01);
  const head = await speaker.speak('[beat] Hello again.', SETTINGS);
  assert.ok(Math.abs((head.duration || 0) - 2.4) < 0.01);
});

test('a line that is only a pause is silence and needs no voice', async () => {
  const { speaker, calls } = makeSpeaker();
  const item = await speaker.speak('[pause 2s]', SETTINGS);
  assert.equal(calls.length, 0);
  assert.equal(item.duration, 2);
  assert.equal(item.name, 'pause_2s.wav');
  assert.equal(item.prompt, '');
  assert.equal(item.generatedBy, 'Silence');
});

test('a line with nothing to say is refused as before', async () => {
  const { speaker, calls } = makeSpeaker();
  await assert.rejects(() => speaker.speak('[Applause]', SETTINGS), /no text to speak/);
  await assert.rejects(() => speaker.speak('   ', SETTINGS), /no text to speak/);
  assert.equal(calls.length, 0);
});

test('unknown tags are never spoken', async () => {
  const { speaker, calls } = makeSpeaker();
  await speaker.speak('Hello [whispering] there', SETTINGS);
  assert.deepEqual(calls, ['Hello there']);
});

test('text for captions and text for the voice can differ, with the times following the shown words', async () => {
  const { speaker, calls } = makeSpeaker({ timings: true });
  const item = await speaker.speak('Use [[NPX|N P X]] now', SETTINGS);
  assert.deepEqual(calls, ['Use N P X now']);
  assert.equal(item.prompt, 'Use NPX now');
  assert.deepEqual((item.wordTimings || []).map((word) => [word.text, word.start, word.end]), [['Use', 0, 1], ['NPX', 1, 4], ['now', 4, 5]]);
});

test('a long text is spoken in pieces cut at sentence ends and joined, with a gap between', async () => {
  const sentences = ['The first sentence is right here.', 'The second sentence follows it closely.', 'A third one arrives after that.'];
  const { speaker, calls } = makeSpeaker({ maxChars: 70, timings: true });
  const item = await speaker.speak(sentences.join(' '), SETTINGS);
  assert.ok(calls.length >= 2);
  for (const call of calls) assert.ok(call.length <= 70);
  assert.equal(calls.join(' '), sentences.join(' '));
  const words = sentences.join(' ').split(/\s+/).length;
  const gaps = (calls.length - 1) * 0.25;
  assert.ok(Math.abs((item.duration || 0) - (words + gaps)) < 0.02, String(item.duration));
  assert.equal(item.prompt, sentences.join(' '));
  assert.equal((item.wordTimings || []).length, words);
});

test('how many calls a line needs, before and after it is in the memory', async () => {
  const { speaker } = makeSpeaker();
  assert.equal(speaker.pendingCalls('Hello [pause 1s] world.', SETTINGS), 2);
  assert.equal(speaker.pendingCalls('Same. [pause 1s] Same.', SETTINGS), 1, 'identical pieces count once');
  assert.equal(speaker.pendingCalls('[pause 1s]', SETTINGS), 0);
  await speaker.speak('Hello [pause 1s] world.', SETTINGS);
  assert.equal(speaker.pendingCalls('Hello [pause 1s] world.', SETTINGS), 0);
  assert.equal(speaker.pendingCalls('Hello [pause 3s] world.', SETTINGS), 0, 'the pause is not part of what the voice was asked');
  assert.equal(speaker.pendingCalls('Hello there.', SETTINGS), 1);
  assert.equal(speaker.pendingCalls('Hello [pause 1s] world.', SETTINGS, { take: 1 }), 2);
});

test('an engine error reaches the caller unchanged, and nothing failed is remembered', async () => {
  let fail = true;
  const { speaker, calls } = makeSpeaker({ fail: () => (fail ? new Error('Edge voice service did not answer.') : null) });
  await assert.rejects(() => speaker.speak('Hello world.', SETTINGS), (error: Error) => error.message === 'Edge voice service did not answer.');
  fail = false;
  const item = await speaker.speak('Hello world.', SETTINGS);
  assert.equal(calls.length, 2);
  assert.ok(item.url);
});

test('an error in the second piece fails the whole line with the engine\'s own words', async () => {
  const { speaker } = makeSpeaker({ fail: (text) => (text === 'world.' ? new Error('Gemini said no.') : null) });
  await assert.rejects(() => speaker.speak('Hello [pause 1s] world.', SETTINGS), /Gemini said no\./);
});

test('a mood or speed in the line changes the voice\'s speed, pitch and volume, and is neither spoken nor shown', async () => {
  const { speaker, calls, settingsSeen } = makeSpeaker();
  const item = await speaker.speak('[mood: whispering] Hello there.', SETTINGS);
  assert.deepEqual(calls, ['Hello there.']);
  assert.deepEqual([settingsSeen[0].rate, settingsSeen[0].pitch, settingsSeen[0].volume], [-10, -2, -40]);
  assert.equal(item.prompt, 'Hello there.');
  await speaker.speak('Hello [speed: 1.2] there.', { ...SETTINGS, rate: 5 });
  assert.deepEqual(calls[1], 'Hello there.');
  assert.equal(settingsSeen[1].rate, 25, 'added to the voice\'s own speed');
  await speaker.speak('[very angry] [speed: 0.9] Get out.', SETTINGS);
  assert.deepEqual([settingsSeen[2].rate, settingsSeen[2].pitch, settingsSeen[2].volume], [2, -3, 30]);
});

test('the same words with another mood are another recording; the same mood again is reused', async () => {
  const { speaker, calls } = makeSpeaker();
  await speaker.speak('Hello there.', SETTINGS);
  await speaker.speak('[sad] Hello there.', SETTINGS);
  await speaker.speak('[sad] Hello there.', SETTINGS);
  await speaker.speak('[mood: sad] Hello there.', SETTINGS);
  assert.equal(calls.length, 2, 'plain once, sad once (two ways of writing it)');
  assert.equal(speaker.pendingCalls('[sad] Hello there.', SETTINGS), 0);
  assert.equal(speaker.pendingCalls('[tired] Hello there.', SETTINGS), 1);
  assert.equal(speaker.pendingCalls('Hello there.', SETTINGS), 0);
});

test('an engine without speed, pitch and volume says the line as usual, and a mood is never read aloud', async () => {
  const { speaker, calls, settingsSeen } = makeSpeaker();
  const gemini: VoiceSettings = { engine: 'gemini', voice: 'Kore', rate: 0, pitch: 0, volume: 0 };
  await speaker.speak('[mood: angry] Get out.', gemini);
  assert.deepEqual(calls, ['Get out.'], 'the engine gets the words only: Gemini is told how to say them with its settings, not in the text');
  assert.deepEqual(settingsSeen[0], { ...gemini, style: 'angrily' });
  await speaker.speak('[mood: mysterious] Hello.', SETTINGS);
  assert.deepEqual(calls[1], 'Hello.');
  assert.deepEqual(settingsSeen[1], SETTINGS, 'an unknown mood changes nothing');
});

test('an ElevenLabs voice gets the change of a mood with its settings, and another mood is another recording', async () => {
  const { speaker, calls, settingsSeen } = makeSpeaker();
  const eleven: VoiceSettings = { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0 };
  await speaker.speak('[mood: excited] Hello there.', eleven);
  assert.deepEqual(calls, ['Hello there.']);
  assert.deepEqual(settingsSeen[0].expression, { rate: 15, stability: -0.25, style: 0.35 });
  assert.deepEqual([settingsSeen[0].rate, settingsSeen[0].pitch, settingsSeen[0].volume], [0, 0, 0], 'pitch and volume are not ElevenLabs controls');
  await speaker.speak('[mood: excited] Hello there.', eleven);
  await speaker.speak('[mood: calm] Hello there.', eleven);
  await speaker.speak('Hello there.', eleven);
  assert.equal(calls.length, 3, 'excited once, calm once, plain once');
  assert.equal(settingsSeen[1].expression!.stability, 0.15, 'calm');
  assert.equal(settingsSeen[2].expression, undefined, 'a plain line asks for nothing extra');
  assert.equal(speaker.pendingCalls('[mood: excited] Hello there.', eleven), 0);
  assert.equal(speaker.pendingCalls('[mood: sad] Hello there.', eleven), 1);
});

test('an ElevenLabs model is part of what is spoken and remembered, and other engines ignore it', async () => {
  const { speaker, calls, settingsSeen } = makeSpeaker();
  const eleven: VoiceSettings = { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0 };
  await speaker.speak('Hello there.', eleven);
  await speaker.speak('Hello there.', { ...eleven, model: 'eleven_v3' });
  await speaker.speak('Hello there.', { ...eleven, model: 'eleven_v3' });
  assert.equal(calls.length, 2, 'default once, v3 once');
  assert.equal(settingsSeen[1].model, 'eleven_v3');
  await speaker.speak('Hello there.', SETTINGS);
  await speaker.speak('Hello there.', { ...SETTINGS, model: 'eleven_v3' });
  assert.equal(calls.length, 3, 'an Edge voice does not care which ElevenLabs model is chosen');
  assert.equal(speaker.pendingCalls('Hello there.', { ...eleven, model: 'eleven_v3' }), 0);
  assert.equal(speaker.pendingCalls('Hello there.', { ...eleven, model: 'eleven_flash_v2_5' }), 1);
});

test('a pronunciation for one voice or one language is used by that voice only, and is another recording in the memory', async () => {
  const list = [{ write: 'Meera', say: 'Mee-ra', voice: 'en-US-AriaNeural' }, { write: 'Meera', say: 'मीरा', language: 'hi' }];
  const { speaker, calls } = makeSpeaker();
  const hindi = { ...SETTINGS, voice: 'hi-IN-SwaraNeural' };
  const german = { ...SETTINGS, voice: 'de-DE-KatjaNeural' };
  await speaker.speak('Meera is here', SETTINGS, { pronunciations: list });
  await speaker.speak('Meera is here', hindi, { pronunciations: list });
  await speaker.speak('Meera is here', german, { pronunciations: list });
  assert.deepEqual(calls, ['Mee-ra is here', 'मीरा is here', 'Meera is here']);
  for (const voice of [SETTINGS, hindi, german]) assert.equal(speaker.pendingCalls('Meera is here', voice, { pronunciations: list }), 0, voice.voice);
  assert.equal(speaker.pendingCalls('Meera is here', SETTINGS, { pronunciations: [] }), 1, 'without the entry it is another recording');
});

test('a voice with no language in its name takes the language of the text for the entries of a language', async () => {
  const list = [{ write: 'Ravi', say: 'રવિ', language: 'gu' }];
  const { speaker, calls } = makeSpeaker();
  const eleven: VoiceSettings = { engine: 'elevenlabs', voice: 'abc123', rate: 0, pitch: 0, volume: 0 };
  await speaker.speak('નમસ્તે Ravi', eleven, { pronunciations: list });
  await speaker.speak('Hello Ravi', eleven, { pronunciations: list });
  assert.deepEqual(calls, ['નમસ્તે રવિ', 'Hello Ravi']);
});

/** A voice whose sound is 0.5 s of quiet, one second of speech and 0.5 s of quiet, whatever it says. */
const RATE_OF_SOUND = 24000;
const roomy = (): Float32Array => {
  const out = new Float32Array(RATE_OF_SOUND * 2);
  for (let i = Math.round(RATE_OF_SOUND * 0.5); i < Math.round(RATE_OF_SOUND * 1.5); i += 1) out[i] = 0.3 * Math.sin((2 * Math.PI * 220 * i) / RATE_OF_SOUND);
  return out;
};
const makeRoomySpeaker = (options: { timed?: boolean; decode?: (item: MediaItem) => Promise<{ samples: Float32Array; rate: number }> } = {}) => {
  let counter = 0;
  const decodes: string[] = [];
  const speaker = createSpeaker({
    synth: async (text) => {
      counter += 1;
      return {
        id: `room-${counter}`, name: `Room_${counter}.wav`, type: 'audio', url: `data:audio/wav;base64,AAAA${counter}`, source: 'generated', generatedBy: 'test voice', prompt: text, duration: 2,
        ...(options.timed ? { wordTimings: [{ text: 'Hello', start: 0.5, end: 1 }, { text: 'there.', start: 1, end: 1.5 }], wordTimingSource: 'edge' as const } : {}),
      } satisfies MediaItem;
    },
    decode: options.decode ?? (async (item) => { decodes.push(item.id); return { samples: roomy(), rate: RATE_OF_SOUND }; }),
    toUrl: (bytes, mime) => `blob:${mime}:${bytes.length}`,
    cache: new ClipCache<MediaItem>(),
    maxCharsFor: () => 0,
  });
  return { speaker, decodes };
};

test('a clip the voice did not time carries where the speech is in its sound, found once and free', async () => {
  const { speaker, decodes } = makeRoomySpeaker();
  const item = await speaker.speak('Hello there.', SETTINGS);
  assert.equal(item.speechRuns?.length, 1);
  assert.ok(Math.abs(item.speechRuns![0].start - 0.5) < 0.03 && Math.abs(item.speechRuns![0].end - 1.5) < 0.03, JSON.stringify(item.speechRuns));
  assert.equal(decodes.length, 1);
  assert.equal(item.wordTimings, undefined, 'no word times are invented: only where the speech is');
});

test('a clip the voice timed itself is not analysed', async () => {
  const { speaker, decodes } = makeRoomySpeaker({ timed: true });
  const item = await speaker.speak('Hello there.', SETTINGS);
  assert.equal(item.speechRuns, undefined);
  assert.equal(decodes.length, 0);
  assert.equal(item.wordTimings?.length, 2);
});

test('a line cut and joined, with a pause, is analysed as a whole and its pause is a gap in the speech', async () => {
  const { speaker } = makeRoomySpeaker();
  const item = await speaker.speak('Hello there. [pause 1s] How are you?', SETTINGS);
  assert.ok(item.speechRuns && item.speechRuns.length >= 2, JSON.stringify(item.speechRuns));
  const gap = item.speechRuns![1].start - item.speechRuns![0].end;
  assert.ok(gap >= 1, 'the written pause is at least a second of quiet: ' + gap);
});

test('a clip that cannot be read, or has no speech in it, is still spoken, with no speech map', async () => {
  const broken = makeRoomySpeaker({ decode: async () => { throw new Error('cannot decode'); } });
  const item = await broken.speaker.speak('Hello there.', SETTINGS);
  assert.equal(item.speechRuns, undefined);
  assert.equal(item.prompt, 'Hello there.');
  const silent = makeRoomySpeaker({ decode: async () => ({ samples: new Float32Array(RATE_OF_SOUND), rate: RATE_OF_SOUND }) });
  assert.equal((await silent.speaker.speak('Hello there.', SETTINGS)).speechRuns, undefined);
});

test('a Gemini line told to be said angrily is another recording than the same words said plainly, and is remembered', async () => {
  const { speaker, calls, settingsSeen } = makeSpeaker();
  const gemini: VoiceSettings = { engine: 'gemini', voice: 'Kore', rate: 0, pitch: 0, volume: 0 };
  await speaker.speak('Get out.', gemini);
  await speaker.speak('[mood: angry] Get out.', gemini);
  await speaker.speak('[mood: sad] Get out.', gemini);
  await speaker.speak('[mood: angry] Get out.', gemini);
  assert.equal(calls.length, 3, 'plain, angry and sad are three recordings; angry again is remembered');
  assert.deepEqual(settingsSeen.map((used) => used.style), [undefined, 'angrily', 'sadly']);
  assert.equal(speaker.pendingCalls('[mood: angry] Get out.', gemini), 0);
  assert.equal(speaker.pendingCalls('[mood: tired] Get out.', gemini), 1);
  // Other engines do not care about a style: the same words in the same voice are the same recording.
  await speaker.speak('Hello.', SETTINGS);
  assert.equal(speaker.pendingCalls('Hello.', { ...SETTINGS, style: 'angrily' }), 0);
});

test('an Eleven v3 line is told with audio tags, which are another recording than the plain line, and other models do not care', async () => {
  const { speaker, calls, settingsSeen } = makeSpeaker();
  const v3: VoiceSettings = { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0, model: 'eleven_v3' };
  await speaker.speak('Get out.', v3);
  await speaker.speak('[mood: angry] Get out.', v3);
  await speaker.speak('[mood: sad] [speed: 1.3] Get out.', v3);
  await speaker.speak('[mood: angry] Get out.', v3);
  assert.equal(calls.length, 3, 'plain, angry and sad-and-quick are three recordings; angry again is remembered');
  assert.deepEqual(calls, ['Get out.', 'Get out.', 'Get out.'], 'the words are the same; the tags travel with the settings');
  assert.deepEqual(settingsSeen.map((used) => used.style), [undefined, '[angry]', '[sad] [quickly]']);
  assert.equal(settingsSeen[1].expression, undefined);
  // The same words on the older model use the speed, stability and style and no tags.
  const v2: VoiceSettings = { ...v3, model: 'eleven_multilingual_v2' };
  await speaker.speak('[mood: angry] Get out.', v2);
  const last = settingsSeen[settingsSeen.length - 1];
  assert.equal(last.style, undefined);
  assert.ok(last.expression);
});

test('a sound cue goes to an Eleven v3 voice where it stands, and to no other voice', async () => {
  const { speaker, calls } = makeSpeaker();
  const v3: VoiceSettings = { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0, model: 'eleven_v3' };
  const v2: VoiceSettings = { ...v3, model: 'eleven_multilingual_v2' };
  const item = await speaker.speak('Well [sighs] I suppose so. [laughs] Fine.', v3);
  assert.deepEqual(calls, ['Well [sighs] I suppose so. [laughs] Fine.'], 'one call, the cues where they stand');
  assert.equal(item.prompt, 'Well I suppose so. Fine.', 'captions never show a cue');
  await speaker.speak('Well [sighs] I suppose so. [laughs] Fine.', v2);
  await speaker.speak('Well [sighs] I suppose so. [laughs] Fine.', { ...SETTINGS });
  assert.deepEqual(calls.slice(1), ['Well I suppose so. Fine.', 'Well I suppose so. Fine.'], 'the older model and an Edge voice never see the cue, and no stray space is left');
  // Another cue is another recording; the same cue again is remembered.
  await speaker.speak('Well [laughs] I suppose so. [laughs] Fine.', v3);
  await speaker.speak('Well [laughs] I suppose so. [laughs] Fine.', v3);
  assert.equal(calls.length, 4);
});

test('a respelling never reaches into a sound cue, and the language is read from the words only', async () => {
  const { speaker, calls } = makeSpeaker();
  const v3: VoiceSettings = { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0, model: 'eleven_v3' };
  const pronunciations = [{ write: 'sighs', say: 'SIGHS' }, { write: 'Fine', say: 'fyne' }];
  await speaker.speak('Oh [sighs] Fine, it sighs.', v3, { pronunciations });
  assert.deepEqual(calls, ['Oh [sighs] fyne, it SIGHS.']);
});

test('how many calls a line with a cue needs is the same as speaking it', async () => {
  const { speaker } = makeSpeaker();
  const v3: VoiceSettings = { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0, model: 'eleven_v3' };
  assert.equal(speaker.pendingCalls('Hello [sighs] there.', v3), 1);
  await speaker.speak('Hello [sighs] there.', v3);
  assert.equal(speaker.pendingCalls('Hello [sighs] there.', v3), 0);
  assert.equal(speaker.pendingCalls('Hello [laughs] there.', v3), 1, 'another cue is not remembered');
  assert.equal(speaker.pendingCalls('Hello [laughs] there.', { ...v3, model: 'eleven_multilingual_v2' }), 1);
});

test('a piece of a long line that is only a sound cue is not sent alone', async () => {
  const { speaker, calls } = makeSpeaker({ maxChars: 60 });
  const v3: VoiceSettings = { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0, model: 'eleven_v3' };
  const plan = speaker.planFor('The quick brown fox jumps over the lazy dog every morning. [sighs]', v3);
  assert.ok(plan.parts.some((part) => part.kind === 'speech' && part.text === '[sighs]'), 'the cut left the cue alone in its piece');
  assert.equal(speaker.pendingCalls('The quick brown fox jumps over the lazy dog every morning. [sighs]', v3), 1, 'it is not counted as a call');
  const item = await speaker.speak('The quick brown fox jumps over the lazy dog every morning. [sighs]', v3);
  assert.deepEqual(calls, ['The quick brown fox jumps over the lazy dog every morning.']);
  assert.equal(item.prompt, 'The quick brown fox jumps over the lazy dog every morning.');
});

test('another voice setting made on the page is another recording, and only ElevenLabs reads it', async () => {
  const { speaker, calls, settingsSeen } = makeSpeaker();
  const eleven: VoiceSettings = { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0 };
  await speaker.speak('Get out.', eleven);
  await speaker.speak('Get out.', { ...eleven, elevenSettings: { stability: 0.3 } });
  await speaker.speak('Get out.', { ...eleven, elevenSettings: { stability: 0.3 } });
  await speaker.speak('Get out.', { ...eleven, elevenSettings: { stability: 0.35 } });
  await speaker.speak('Get out.', { ...eleven, elevenSettings: { style: 0.4, stability: 0.3 } });
  assert.equal(calls.length, 4, 'plain, 0.3, 0.35 and 0.3 with a style are four recordings; 0.3 again is remembered');
  assert.deepEqual(settingsSeen.map((used) => used.elevenSettings), [undefined, { stability: 0.3 }, { stability: 0.35 }, { style: 0.4, stability: 0.3 }]);
  assert.equal(speaker.pendingCalls('Get out.', { ...eleven, elevenSettings: { stability: 0.3 } }), 0);
  assert.equal(speaker.pendingCalls('Get out.', { ...eleven, elevenSettings: { stability: 0.9 } }), 1);
  // Another engine ignores it: the same line with and without it is one recording.
  await speaker.speak('Hello there.', SETTINGS);
  await speaker.speak('Hello there.', { ...SETTINGS, elevenSettings: { stability: 0.3 } });
  assert.equal(calls.filter((text) => text === 'Hello there.').length, 1);
  // A mood on top of the setting is another recording again.
  await speaker.speak('[mood: angry] Get out.', { ...eleven, elevenSettings: { stability: 0.3 } });
  assert.equal(speaker.pendingCalls('[mood: angry] Get out.', { ...eleven, elevenSettings: { stability: 0.3 } }), 0);
  assert.equal(settingsSeen[settingsSeen.length - 1].elevenSettings?.stability, 0.3, 'the setting travels with the mood');
  assert.ok(settingsSeen[settingsSeen.length - 1].expression, 'and the mood\'s change is still there to be added to it');
});

test('a setting of one ElevenLabs voice changes the recordings of that voice only', async () => {
  const { speaker, calls, settingsSeen } = makeSpeaker();
  const base: VoiceSettings = { engine: 'elevenlabs', voice: 'abc', rate: 0, pitch: 0, volume: 0, elevenVoiceSettings: { abc: { stability: 0.3 } } };
  await speaker.speak('Get out.', base);
  await speaker.speak('Get out.', { ...base, voice: 'xyz' });
  await speaker.speak('Get out.', { ...base, voice: 'xyz', elevenVoiceSettings: { abc: { stability: 0.9 } } });
  assert.equal(calls.length, 2, 'the other voice has nothing of its own: a change to abc does not make it a new recording');
  await speaker.speak('Get out.', { ...base, elevenVoiceSettings: { abc: { stability: 0.9 } } });
  assert.equal(calls.length, 3, 'but the same voice with another setting is one');
  assert.equal(speaker.pendingCalls('Get out.', base), 0);
  // The shared set and the voice's own are one tuning for the memory: the same result either way is the same recording.
  await speaker.speak('Hello.', { ...base, voice: 'abc', elevenVoiceSettings: { abc: { stability: 0.3 } }, elevenSettings: { speed: 0.9 } });
  assert.equal(speaker.pendingCalls('Hello.', { ...base, voice: 'abc', elevenVoiceSettings: { abc: { stability: 0.3, speed: 0.9 } } }), 0);
  assert.ok(settingsSeen.length === calls.length);
});
