import test from 'node:test';
import assert from 'node:assert/strict';

import { voiceSpeakText } from './voiceScriptFlowTools.ts';
import { createMcpHarness, createTestContext } from '../mcpHarness.ts';

test('scriptflow_split and scriptflow_templates work without the browser', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  const split = await mcp.call('scriptflow_split', { script: 'INT. HALL - DAY\nShe enters.\n\nEXT. GARDEN - NIGHT\nRain falls.' });
  assert.equal(split.count, 2);
  const scenes = split.scenes as Array<{ slugline: string; text: string }>;
  assert.match(scenes[1].slugline, /GARDEN/);
  assert.equal(scenes[0].text, 'She enters.');

  const pieces = await mcp.call('scriptflow_split', { script: 'One two three four. Five six seven eight. Nine ten eleven twelve.', mode: 'words', clipSeconds: 2 });
  assert.equal(pieces.count, 3);

  const list = await mcp.call('scriptflow_templates', {});
  assert.ok((list.templates as unknown[]).length >= 8);
  const built = await mcp.call('scriptflow_templates', { templateId: 'tpl-anime', sceneText: 'A boy runs to the train.', aspectRatio: '9:16' });
  assert.match(String(built.instruction), /anime/i);
  assert.match(String(built.instruction), /A boy runs to the train/);
});

const withMemoryStorage = () => {
  const store = new Map<string, string>();
  const g = globalThis as unknown as { window?: Record<string, unknown> };
  const previous = g.window;
  g.window = {
    ...(previous ?? {}),
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, String(value)); },
      removeItem: (key: string) => { store.delete(key); },
    },
  };
  return () => { g.window = previous; };
};

test('pronunciation list: get, add, replace and remove', async () => {
  const restore = withMemoryStorage();
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    assert.equal((await mcp.call('voice_pronunciations_get', {})).count, 0);
    const added = await mcp.call('voice_pronunciations_set', { entries: [{ write: 'Ekadashi', say: 'Eka-dashi' }, { write: 'AI', say: 'A I', matchCase: true }, { write: ' ', say: 'x' }] });
    assert.equal(added.count, 2);
    const updated = await mcp.call('voice_pronunciations_set', { entries: [{ write: 'ekadashi', say: 'Ekaa-dashi' }] });
    assert.equal(updated.count, 2, 'same word in any case is updated, not added');
    const read = await mcp.call('voice_pronunciations_get', {});
    assert.deepEqual(read.entries, [{ write: 'AI', say: 'A I', matchCase: true }, { write: 'ekadashi', say: 'Ekaa-dashi' }]);

    assert.equal(voiceSpeakText('AI on Ekadashi, ai.'), 'A I on Ekaa-dashi, ai.');
    assert.equal(voiceSpeakText('AI on Ekadashi.', false), 'AI on Ekadashi.');

    assert.equal((await mcp.call('voice_pronunciations_set', { remove: ['EKADASHI'] })).count, 1);
    const replaced = await mcp.call('voice_pronunciations_set', { mode: 'replace', entries: [{ write: 'राम', say: 'रा-म' }] });
    assert.deepEqual(replaced.entries, [{ write: 'राम', say: 'रा-म' }]);
    assert.equal(voiceSpeakText('राम और रामायण'), 'रा-म और रामायण');
  } finally {
    mcp.dispose();
    restore();
  }
});

test('voice_speak offers applyPronunciations', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  const speak = mcp.list().find((tool) => tool.name === 'voice_speak');
  const properties = (speak?.inputSchema as { properties?: Record<string, { type?: string }> }).properties || {};
  assert.equal(properties.applyPronunciations?.type, 'boolean');
  assert.ok(mcp.list().some((tool) => tool.name === 'voice_pronunciations_get'));
  // The paid check still comes first, whatever applyPronunciations says.
  const refused = await mcp.call('voice_speak', { text: 'Hello', engine: 'gemini', applyPronunciations: false });
  assert.equal(refused.ok, false);
  mcp.dispose();
});

test('paid voice engines need confirm', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  const refused = await mcp.call('voice_speak', { text: 'Hello', engine: 'elevenlabs' });
  assert.equal(refused.ok, false);
  assert.match(String(refused.message), /confirm: true/);
});

test('the offline local engine is a free engine: the tool knows it and asks for no confirm', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  const speak = mcp.list().find((tool) => tool.name === 'voice_speak');
  const engine = (speak?.inputSchema as { properties?: Record<string, { enum?: string[] }> }).properties?.engine;
  assert.ok(engine?.enum?.includes('local'));
  // The test harness has no app to speak with, so the call fails; what matters is that it is not refused for credits.
  const result = await mcp.call('voice_speak', { text: 'Hello', engine: 'local', voice: 'af_heart' });
  assert.equal(result.ok, false);
  assert.doesNotMatch(String(result.message), /confirm: true/);
  mcp.dispose();
});

const edgeClip = (extra: Record<string, unknown> = {}): any => ({
  id: 'clip-1', name: 'Aria_Hello_there.mp3', type: 'audio', url: 'data:audio/mpeg;base64,AAAA', source: 'generated', prompt: 'Hello there. This is timed.', duration: 4,
  wordTimings: [
    { text: 'Hello', start: 0.1, end: 0.5 }, { text: 'there', start: 0.5, end: 0.9 },
    { text: 'This', start: 2.0, end: 2.3 }, { text: 'is', start: 2.3, end: 2.5 }, { text: 'timed', start: 2.5, end: 3.2 },
  ],
  wordTimingSource: 'edge',
  ...extra,
});

test('voice_captions returns SRT, WebVTT and JSON for an Edge clip, timed by the voice', async () => {
  const { ctx } = createTestContext({ mediaItems: [edgeClip()] });
  const mcp = await createMcpHarness(ctx);
  try {
    const srt = await mcp.call('voice_captions', { mediaId: 'clip-1' });
    assert.equal(srt.source, 'edge');
    assert.equal(srt.filename, 'Aria_Hello_there.srt');
    assert.equal(srt.matched, 5);
    assert.equal(srt.content, '1\n00:00:00,100 --> 00:00:00,900\nHello there.\n\n2\n00:00:02,000 --> 00:00:03,200\nThis is timed.\n');
    const vtt = await mcp.call('voice_captions', { mediaId: 'clip-1', format: 'vtt', speaker: 'Ravi' });
    assert.match(String(vtt.content), /^WEBVTT\n\n1\n00:00:00\.100 --> 00:00:00\.900\n<v Ravi>Hello there\.\n/);
    const remotion = await mcp.call('voice_captions', { mediaId: 'clip-1', format: 'remotion' });
    assert.equal(JSON.parse(String(remotion.content)).length, 5);
  } finally {
    mcp.dispose();
  }
});

test('voice_captions says when the times are only estimated, and refuses bad input', async () => {
  const { ctx } = createTestContext({ mediaItems: [edgeClip({ id: 'clip-2', wordTimings: undefined, wordTimingSource: undefined }), edgeClip({ id: 'clip-3', prompt: '' }), { id: 'v', name: 'x.mp4', type: 'video', url: 'data:', source: 'generated' }] });
  const mcp = await createMcpHarness(ctx);
  try {
    const guessed = await mcp.call('voice_captions', { mediaId: 'clip-2' });
    assert.equal(guessed.source, 'estimated');
    assert.match(String(guessed.timing), /estimated/);
    assert.equal(guessed.words, 5);
    const failed = async (args: Record<string, unknown>, pattern: RegExp) => {
      const result = await mcp.call('voice_captions', args);
      assert.equal(result.ok, false);
      assert.match(String(result.message), pattern);
    };
    await failed({ mediaId: 'missing' }, /No media item/);
    await failed({ mediaId: 'v' }, /not an audio clip/);
    await failed({ mediaId: 'clip-3' }, /no saved text/);
    const withText = await mcp.call('voice_captions', { mediaId: 'clip-3', text: 'Hello there.' });
    assert.equal(withText.matched, 2);
    // Transcribing spends credits, so it needs confirm before anything is sent.
    await failed({ mediaId: 'clip-2', transcribe: true }, /confirm: true/);
  } finally {
    mcp.dispose();
  }
});

test('voice_speak offers the custom server engine, and paid engines still need confirm', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const speak = mcp.list().find((tool) => tool.name === 'voice_speak') as any;
    assert.ok(speak.inputSchema.properties.engine.enum.includes('custom'));
    assert.match(speak.description, /custom.*voice server/);
    const refused = await mcp.call('voice_speak', { text: 'Hello', engine: 'elevenlabs' });
    assert.equal(refused.ok, false);
    assert.match(String(refused.message), /confirm: true/);
  } finally {
    mcp.dispose();
  }
});

test('voice_models_list filters by licence, task, language and hardware, and says nothing is installed', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const all = await mcp.call('voice_models_list', {});
    assert.equal(all.installed, 0);
    assert.equal(all.checked, '2026-11-21');
    assert.equal(all.matches, all.total);
    assert.ok((all.models as any[]).every((model) => model.tried === false));

    // Gujarati cloning: the only model is personal use only.
    const gujaratiClone = await mcp.call('voice_models_list', { language: 'gu', task: 'clone' });
    assert.deepEqual((gujaratiClone.models as any[]).map((model) => [model.id, model.commercialUse]), [['omnivoice', 'no']]);

    // Commercial speech to text for Hindi.
    const hindiAsr = await mcp.call('voice_models_list', { language: 'hi', task: 'transcribe', use: 'commercial' });
    assert.deepEqual((hindiAsr.models as any[]).map((model) => model.id), ['faster-whisper-small', 'qwen3-asr']);

    const small = await mcp.call('voice_models_list', { fitsGb: 4, task: 'speak', use: 'commercial' });
    const ids = (small.models as any[]).map((model) => model.id);
    assert.ok(ids.includes('kokoro-82m') && !ids.includes('voxcpm2'));
    // Bad filter values are ignored rather than failing.
    assert.equal((await mcp.call('voice_models_list', { task: 'nonsense', language: 'xx', use: 'weird' })).matches, all.total);
  } finally {
    mcp.dispose();
  }
});

test('the server tools exist, and there is no tool that changes the server', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const names = mcp.list().map((tool) => tool.name);
    assert.ok(names.includes('voice_server_get'));
    // Only the user changes where text is sent; an agent cannot redirect it.
    assert.ok(!names.some((name) => /^voice_server_(set|update|save|configure)/.test(name)));
    const tool = mcp.list().find((entry) => entry.name === 'voice_server_get') as any;
    assert.ok(!tool.writes);
  } finally {
    mcp.dispose();
  }
});

test('voice_script_check reads directives and warnings without speaking, and is read-only', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const tool = mcp.list().find((entry) => entry.name === 'voice_script_check') as any;
    assert.ok(tool);
    assert.ok(!tool.writes);
    const result = await mcp.call('voice_script_check', { text: 'Hello [pause 1s] world.\n[Applause] Use [[NPX|N P X]] now.\n[pause 30s]' });
    assert.equal(result.usesDirectives, true);
    assert.equal(result.pauses, 2);
    assert.equal(result.pauseSeconds, 11);
    assert.equal(result.shownSpokenPairs, 1);
    assert.equal(result.shownText, 'Hello world.\nUse NPX now.\n');
    const warnings = result.warnings as Array<{ line: number; message: string }>;
    assert.deepEqual(warnings.map((entry) => entry.line), [2, 3]);
    assert.match(warnings[0].message, /not a tag/);
    assert.match(warnings[1].message, /at most 10 seconds/);
    const lines = result.lines as Array<{ line: number; pieces: number; silentSeconds: number; spoken?: string }>;
    assert.deepEqual(lines.map((entry) => [entry.line, entry.pieces, entry.silentSeconds]), [[1, 2, 1], [2, 1, 0], [3, 0, 10]]);
    assert.equal(lines[1].spoken, 'Use N P X now.');

    const plain = await mcp.call('voice_script_check', { text: 'Just words here.' });
    assert.equal(plain.usesDirectives, false);
    assert.equal(plain.summary, 'no directives');
  } finally {
    mcp.dispose();
  }
});

test('voice_script_check shows how a long line is cut at sentence ends for an engine with a limit', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const sentence = 'यह एक बहुत लंबा वाक्य है जो काफी देर तक चलता है।';
    const result = await mcp.call('voice_script_check', { text: Array.from({ length: 5 }, () => sentence).join(' '), maxChars: 80 });
    const lines = result.lines as Array<{ pieces: number; cutAtSentenceEnds?: boolean; silentSeconds: number }>;
    assert.ok(lines[0].pieces >= 3);
    assert.equal(lines[0].cutAtSentenceEnds, true);
    assert.ok(lines[0].silentSeconds > 0);
    const whole = await mcp.call('voice_script_check', { text: sentence, maxChars: 80 });
    assert.equal((whole.lines as Array<{ pieces: number }>)[0].pieces, 1);
  } finally {
    mcp.dispose();
  }
});

const audio = (id: string, duration: number) => ({ id, type: 'audio', name: `${id}.wav`, url: `data:${id}`, duration, source: 'generated' }) as any;

test('voice_dialogue_place puts each speaker on a track of their own with gaps between turns', async () => {
  const { ctx, state } = createTestContext({ mediaItems: [audio('l1', 2), audio('l2', 3), audio('l3', 1), audio('l4', 2)] });
  const mcp = await createMcpHarness(ctx);
  try {
    assert.ok(mcp.list().some((entry) => entry.name === 'voice_dialogue_place'));
    const result = await mcp.call('voice_dialogue_place', {
      levelSpeakers: false,
      lines: [{ mediaId: 'l1', speaker: 'Ravi' }, { mediaId: 'l2', speaker: 'Meera' }, { mediaId: 'l3', speaker: 'Ravi' }, { mediaId: 'l4', speaker: 'Meera', interrupts: true }],
    });
    assert.equal(result.placed, 4);
    assert.deepEqual(result.tracks, ['Ravi', 'Meera']);
    assert.equal(result.tracksAdded, 2);
    const lines = result.lines as Array<{ mediaId: string; start: number; end: number; track: string; gapBefore: number; why: string }>;
    assert.equal(lines[0].start, 0);
    assert.equal(lines[1].why, 'turn');
    assert.ok(lines[1].gapBefore > 0.3 && lines[1].gapBefore < 0.4, String(lines[1].gapBefore));
    assert.equal(lines[3].why, 'overlap');
    assert.ok(lines[3].start < lines[2].end, 'the interrupting line starts before the line it cuts into ends');
    const names = state.timelineTracks.filter((track) => track.type === 'audio').map((track) => track.name);
    assert.deepEqual(names, ['A1', 'Ravi', 'Meera']);
    const meera = state.timelineTracks.find((track) => track.name === 'Meera')!;
    assert.equal(state.timelineClips.filter((clip) => clip.trackId === meera.id).length, 2);
    assert.equal(result.levelNote, undefined, 'levelling was switched off, so there is nothing to say about it');
  } finally {
    mcp.dispose();
  }
});

test('voice_dialogue_place: back to back, a shared track, silent clips, a start time, and bad input', async () => {
  const { ctx, state } = createTestContext({ mediaItems: [audio('a', 2), audio('b', 3), audio('gap', 1.5), { id: 'pic', type: 'image', name: 'pic', url: 'x', source: 'upload' } as any] });
  const mcp = await createMcpHarness(ctx);
  try {
    const result = await mcp.call('voice_dialogue_place', {
      levelSpeakers: false, gaps: 'none', tracks: false, start: 10,
      lines: [{ mediaId: 'a', speaker: 'Ravi' }, { mediaId: 'gap', speaker: 'Ravi', silent: true }, { mediaId: 'b', speaker: 'Meera' }],
    });
    assert.equal(result.placed, 2, 'the silent clip keeps its time but is not placed');
    assert.deepEqual(result.tracks, ['Voice']);
    const lines = result.lines as Array<{ start: number; end: number; placed: boolean }>;
    assert.deepEqual(lines.map((line) => [line.start, line.end, line.placed]), [[10, 12, true], [12, 13.5, false], [13.5, 16.5, true]]);
    assert.deepEqual([result.start, result.end], [10, 16.5], 'start and end are where the dialogue begins and ends');
    assert.equal(state.timelineClips.filter((clip) => clip.mediaId === 'gap').length, 0);

    const refused = async (args: Record<string, unknown>, pattern: RegExp) => {
      const answer = await mcp.call('voice_dialogue_place', args);
      assert.equal(answer.ok, false);
      assert.match(String(answer.message), pattern);
    };
    await refused({ lines: [] }, /Pass the lines/);
    await refused({ lines: [{ mediaId: 'nope' }] }, /no media item "nope"/);
    await refused({ lines: [{ mediaId: 'pic' }] }, /not an audio clip/);
  } finally {
    mcp.dispose();
  }
});

test('voice_dialogue_place says so when the speakers cannot be measured, and still places everything', async () => {
  const { ctx } = createTestContext({ mediaItems: [audio('a', 2), audio('b', 2)] });
  const mcp = await createMcpHarness(ctx);
  try {
    const result = await mcp.call('voice_dialogue_place', { lines: [{ mediaId: 'a', speaker: 'Ravi' }, { mediaId: 'b', speaker: 'Meera' }] });
    assert.equal(result.placed, 2);
    assert.match(String(result.levelNote), /could not be measured/);
  } finally {
    mcp.dispose();
  }
});

test('voice_script_check counts interruptions', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const result = await mcp.call('voice_script_check', { text: 'Ravi: I think\nMeera: [interrupt] No!' });
    assert.equal(result.interruptions, 1);
    assert.equal((result.lines as Array<{ interrupts?: boolean }>)[1].interrupts, true);
    assert.equal((result.warnings as unknown[]).length, 0);
  } finally {
    mcp.dispose();
  }
});

test('voice_translate_script refuses an unknown language and needs confirm with a paid text provider', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  const { setVoiceTranslationAsker } = await import('./voiceScriptFlowTools.ts');
  setVoiceTranslationAsker(async () => '{"lines":[]}');
  try {
    const unknown = await mcp.call('voice_translate_script', { text: 'Hello', to: 'xx' });
    assert.equal(unknown.ok, false);
    assert.match(String(unknown.message), /Unknown language "xx"[^]*hi, gu/);
    const unconfirmed = await mcp.call('voice_translate_script', { text: 'Hello', to: 'hi' });
    assert.equal(unconfirmed.ok, false);
    assert.match(String(unconfirmed.message), /confirm: true/);
  } finally {
    setVoiceTranslationAsker(null);
    mcp.dispose();
  }
});

test('voice_translate_script returns the script translated, with names and directives carried over, and tells the model the lengths', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  const { setVoiceTranslationAsker } = await import('./voiceScriptFlowTools.ts');
  const prompts: string[] = [];
  setVoiceTranslationAsker(async (prompt) => {
    prompts.push(prompt);
    const input = JSON.parse(prompt.slice(prompt.indexOf('Input:\n') + 7)) as { lines: Array<{ id: number; text: string }> };
    return JSON.stringify({ lines: input.lines.map((line) => ({ id: line.id, text: `${line.text} (hi)` })) });
  });
  try {
    const result = await mcp.call('voice_translate_script', {
      text: 'Ravi: [interrupt] Hello [pause 1s] there.\n\nMeera: Good morning, Ravi.',
      to: 'hi', confirm: true, keep: ['Ravi'], glossary: [{ source: 'Ekadashi', target: 'एकादशी' }],
    });
    assert.equal(result.language, 'Hindi');
    assert.equal(result.mode, 'fit');
    assert.equal(result.translatedLines, 2);
    assert.equal(result.untranslatedLines, 0);
    assert.equal(result.text, 'Ravi: [interrupt] Hello [pause 1s] there. (hi)\n\nMeera: Good morning, Ravi. (hi)');
    assert.match(prompts[0], /"seconds":/);
    assert.match(prompts[0], /Ekadashi = एकादशी/);
    assert.match(prompts[0], /do not translate them[^\n]*Ravi/);
    const same = await mcp.call('voice_translate_script', { text: 'Hello.', to: 'de', mode: 'same', confirm: true });
    assert.equal(same.mode, 'same');
    assert.ok(!/"seconds":/.test(prompts[prompts.length - 1]));
  } finally {
    setVoiceTranslationAsker(null);
    mcp.dispose();
  }
});

test('voice_fit_check compares the length of each translation with its original', async () => {
  const media = (id: string, duration?: number) => ({ id, type: 'audio', name: `${id}.wav`, url: id, source: 'generated', duration }) as any;
  const { ctx } = createTestContext({ mediaItems: [media('o1', 4), media('t1', 4.1), media('o2', 4), media('t2', 5.5), media('o3', 4), media('t3', 4.6), media('o4', 4), media('t4', 2), media('nolen')] });
  const mcp = await createMcpHarness(ctx);
  try {
    const result = await mcp.call('voice_fit_check', { pairs: [1, 2, 3, 4].map((n) => ({ original: `o${n}`, translation: `t${n}` })) });
    assert.deepEqual([result.fits, result.tight, result.long, result.short], [1, 1, 1, 1]);
    const rows = result.results as Array<{ verdict: string; summary: string }>;
    assert.deepEqual(rows.map((row) => row.verdict), ['fits', 'long', 'tight', 'short']);
    assert.match(rows[1].summary, /\+1\.5 s/);
    const failed = async (args: Record<string, unknown>, pattern: RegExp) => {
      const answer = await mcp.call('voice_fit_check', args);
      assert.equal(answer.ok, false);
      assert.match(String(answer.message), pattern);
    };
    await failed({ pairs: [] }, /Pass pairs/);
    await failed({ pairs: [{ original: 'o1', translation: 'missing' }] }, /no media item "missing"/);
    await failed({ pairs: [{ original: 'o1', translation: 'nolen' }] }, /has no length/);
  } finally {
    mcp.dispose();
  }
});

test('voice_dub_lines needs confirm, cuts the transcript into lines with speakers, and uses Timeline times for a clip on the Timeline', async () => {
  const media = { id: 'orig', type: 'video', name: 'scene.mp4', url: 'data:video', source: 'upload', duration: 30 } as any;
  const { ctx } = createTestContext({
    mediaItems: [media, { id: 'pic', type: 'image', name: 'pic', url: 'x', source: 'upload' } as any],
    timelineClips: [{ id: 'c1', mediaId: 'orig', trackId: 'v1', start: 20, end: 30, duration: 10, speed: 1, sourceIn: 5, sourceOut: 15, effect: null }],
  });
  const mcp = await createMcpHarness(ctx);
  const { setDubTranscriber } = await import('./voiceScriptFlowTools.ts');
  const w = (text: string, start: number, end: number, speakerId: string) => ({ text, start, end, speakerId });
  setDubTranscriber(async () => ({
    provider: 'elevenlabs', languageCode: 'eng',
    words: [w('Before', 1, 2, 'a'), w('Hello', 6, 6.5, 'a'), w('there.', 6.6, 7.2, 'a'), w('Hi', 8, 8.3, 'b'), w('back.', 8.4, 9, 'b'), w('After', 20, 21, 'a')],
  }));
  try {
    const refused = await mcp.call('voice_dub_lines', { mediaId: 'orig' });
    assert.equal(refused.ok, false);
    assert.match(String(refused.message), /confirm: true/);
    const result = await mcp.call('voice_dub_lines', { mediaId: 'orig', confirm: true, names: { a: 'Ravi' } });
    assert.equal(result.language, 'en');
    assert.equal(result.origin, 20);
    assert.equal(result.onTimeline, true);
    assert.deepEqual((result.speakers as Array<{ label: string }>).map((entry) => entry.label), ['Speaker 1', 'Speaker 2']);
    const lines = result.lines as Array<{ speaker: string; start: number; end: number; seconds: number; startOnTimeline: number; text: string }>;
    assert.equal(lines.length, 2, 'the words outside the part that plays are left out');
    assert.deepEqual(lines.map((line) => [line.speaker, line.text]), [['Ravi', 'Hello there.'], ['Speaker 2', 'Hi back.']]);
    assert.deepEqual([lines[0].start, lines[0].startOnTimeline, lines[0].seconds], [1, 21, 1.2]);
    assert.equal(result.script, 'Ravi: Hello there.\nSpeaker 2: Hi back.');
    const bad = async (args: Record<string, unknown>, pattern: RegExp) => { const answer = await mcp.call('voice_dub_lines', args); assert.equal(answer.ok, false); assert.match(String(answer.message), pattern); };
    await bad({ mediaId: 'missing', confirm: true }, /No media item/);
    await bad({ mediaId: 'pic', confirm: true }, /not an audio or video clip/);
  } finally {
    setDubTranscriber(null);
    mcp.dispose();
  }
});

test('voice_dialogue_place answers with where the dub really is when the lines are given starts before the end of the audio already on the Timeline', async () => {
  const audio = (id: string, duration: number) => ({ id, type: 'audio', name: `${id}.wav`, url: id, duration, source: 'generated' }) as any;
  const { ctx, state } = createTestContext({
    mediaItems: [audio('orig', 5.4), audio('a', 2.5), audio('b', 2.2)],
    timelineTracks: [{ id: 'audio-1', name: 'A1', type: 'audio', isLocked: false, isMuted: false } as any],
    timelineClips: [{ id: 'o1', mediaId: 'orig', trackId: 'audio-1', start: 0, end: 5.4, duration: 5.4, speed: 1, sourceIn: 0, sourceOut: 5.4, effect: null }],
  });
  const mcp = await createMcpHarness(ctx);
  try {
    // The natural place for a dialogue here would be after the original, at 5.4 s; a dub puts each line where the original was said.
    const result = await mcp.call('voice_dialogue_place', {
      levelSpeakers: false, trim: false,
      lines: [{ mediaId: 'a', speaker: 'Speaker 1', start: 0.2 }, { mediaId: 'b', speaker: 'Speaker 2', start: 3 }],
    });
    assert.deepEqual([result.start, result.end], [0.2, 5.2], 'the span of the clips as placed, not 5.4 to the end of a layout nobody used');
    const lines = result.lines as Array<{ start: number; end: number }>;
    assert.deepEqual(lines.map((line) => [line.start, line.end]), [[0.2, 2.7], [3, 5.2]]);
    const placed = state.timelineClips.filter((clip) => clip.mediaId === 'a' || clip.mediaId === 'b').map((clip) => [clip.start, clip.end]).sort((x, y) => x[0] - y[0]);
    assert.deepEqual(placed, [[0.2, 2.7], [3, 5.2]], 'the answer and the Timeline agree');
    // A start for the whole block still places the lines that have none after it.
    const again = await mcp.call('voice_dialogue_place', { levelSpeakers: false, trim: false, start: 20, lines: [{ mediaId: 'a', speaker: 'Speaker 1' }, { mediaId: 'b', speaker: 'Speaker 2' }] });
    assert.equal(again.start, 20);
    assert.ok(Number(again.end) > 24, String(again.end));
  } finally {
    mcp.dispose();
  }
});

test('voice_dialogue_place puts a line exactly at the start it is given, as a dub does', async () => {
  const audio = (id: string, duration: number) => ({ id, type: 'audio', name: `${id}.wav`, url: id, duration, source: 'generated' }) as any;
  const { ctx, state } = createTestContext({ mediaItems: [audio('a', 2), audio('b', 3), audio('c', 1)] });
  const mcp = await createMcpHarness(ctx);
  try {
    const result = await mcp.call('voice_dialogue_place', {
      levelSpeakers: false,
      lines: [{ mediaId: 'a', speaker: 'Ravi', start: 21 }, { mediaId: 'b', speaker: 'Meera', start: 24.5 }, { mediaId: 'c', speaker: 'Ravi' }],
    });
    const lines = result.lines as Array<{ start: number; end: number; why: string; gapBefore: number }>;
    assert.deepEqual([lines[0].start, lines[0].end, lines[0].why], [21, 23, 'given']);
    assert.deepEqual([lines[1].start, lines[1].end, lines[1].why, lines[1].gapBefore], [24.5, 27.5, 'given', 1.5]);
    assert.equal(lines[2].why, 'turn', 'a line without a start keeps the natural gap');
    assert.equal(lines[2].start, lines[1].end + lines[2].gapBefore, 'and follows from where the line before it was put');
    assert.ok(lines[2].start > 27.5, String(lines[2].start));
    assert.equal(result.start, Math.min(...lines.map((line) => line.start)), 'the summary is the span of the lines as placed');
    assert.equal(result.end, Math.max(...lines.map((line) => line.end)));
    const ravi = state.timelineTracks.find((track) => track.name === 'Ravi')!;
    assert.ok(state.timelineClips.filter((clip) => clip.trackId === ravi.id).some((clip) => clip.start === 21 && clip.mediaId === 'a'));
  } finally {
    mcp.dispose();
  }
});

test('voice_translate_script takes the length of each original line and the language it is in', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  const { setVoiceTranslationAsker } = await import('./voiceScriptFlowTools.ts');
  const prompts: string[] = [];
  setVoiceTranslationAsker(async (prompt) => {
    prompts.push(prompt);
    const input = JSON.parse(prompt.slice(prompt.indexOf('Input:\n') + 7)) as { lines: Array<{ id: number; text: string }> };
    return JSON.stringify({ lines: input.lines.map((line) => ({ id: line.id, text: `${line.text} (de)` })) });
  });
  try {
    await mcp.call('voice_translate_script', { text: 'Ravi: Namaste.\n\nMeera: Kaise ho aap?', to: 'de', from: 'hi', lineSeconds: [1.4, 2.9], confirm: true });
    assert.match(prompts[0], /from Hindi into German/);
    const sent = JSON.parse(prompts[0].slice(prompts[0].indexOf('Input:\n') + 7)).lines as Array<{ seconds: number }>;
    assert.deepEqual(sent.map((line) => line.seconds), [1.4, 2.9]);
  } finally {
    setVoiceTranslationAsker(null);
    mcp.dispose();
  }
});

test('voice_duck_original lowers, mutes and restores the sound of the original clip under the dub lines', async () => {
  const { ctx, state } = createTestContext({
    mediaItems: [{ id: 'orig', type: 'video', name: 'scene.mp4', url: 'x', source: 'upload', duration: 30 } as any],
    timelineClips: [
      { id: 'c1', mediaId: 'orig', trackId: 'v1', start: 8, end: 28, duration: 20, speed: 1, effect: null },
      { id: 'other', mediaId: 'zzz', trackId: 'v1', start: 40, end: 45, duration: 5, speed: 1, effect: null },
    ],
  });
  const mcp = await createMcpHarness(ctx);
  try {
    const lowered = await mcp.call('voice_duck_original', { mediaId: 'orig', lines: [{ start: 10, end: 12 }, { start: 12.2, end: 14 }] });
    assert.equal(lowered.mode, 'lower');
    assert.deepEqual(lowered.clips, ['c1']);
    const frames = state.timelineClips.find((clip) => clip.id === 'c1')!.keyframes!;
    assert.deepEqual(frames.map((frame) => [frame.time, frame.value]), [[1.85, 1], [2, 0.15], [6, 0.15], [6.35, 1]]);
    assert.equal(state.timelineClips.find((clip) => clip.id === 'other')!.keyframes, undefined);
    const muted = await mcp.call('voice_duck_original', { clipId: 'c1', mode: 'mute' });
    assert.equal(muted.mode, 'mute');
    assert.equal(state.timelineClips.find((clip) => clip.id === 'c1')!.volume, 0);
    assert.equal(state.timelineClips.find((clip) => clip.id === 'c1')!.keyframes, undefined);
    const refused = async (args: Record<string, unknown>, pattern: RegExp) => { const answer = await mcp.call('voice_duck_original', args); assert.equal(answer.ok, false); assert.match(String(answer.message), pattern); };
    await refused({ mediaId: 'orig' }, /Pass lines/);
    await refused({ mediaId: 'nothing-here' }, /on the Timeline/);
  } finally {
    mcp.dispose();
  }
});

test('voice_subtitles_at makes one subtitle file from clips placed at given times', async () => {
  const clip = (id: string, text: string, shift: number) => ({ id, type: 'audio', name: id + '.wav', url: id, source: 'generated', duration: 2, prompt: text, wordTimingSource: 'edge', wordTimings: text.split(' ').map((word, index) => ({ text: word, start: shift + index * 0.5, end: shift + index * 0.5 + 0.4 })) }) as any;
  const { ctx } = createTestContext({ mediaItems: [clip('a', 'Hello there.', 0.2), clip('b', 'Good morning.', 0), { id: 'pic', type: 'image', name: 'pic', url: 'x', source: 'upload' } as any, { id: 'quiet', type: 'audio', name: 'quiet.wav', url: 'q', source: 'generated', duration: 1 } as any] });
  const mcp = await createMcpHarness(ctx);
  try {
    const result = await mcp.call('voice_subtitles_at', { lines: [{ mediaId: 'b', start: 5, speaker: 'Meera' }, { mediaId: 'a', start: 1, speaker: 'Ravi' }], trim: false });
    assert.equal(result.source, 'edge');
    assert.equal(result.lines, 2);
    assert.equal(result.content, '1\n00:00:01,200 --> 00:00:02,100\nHello there.\n\n2\n00:00:05,000 --> 00:00:05,900\nGood morning.\n');
    // Clips placed with their quiet start cut (the default of voice_dialogue_place) have their words that much sooner: 'a' is quiet for 0.2 s, 0.12 s of it is cut.
    const trimmed = await mcp.call('voice_subtitles_at', { lines: [{ mediaId: 'b', start: 5 }, { mediaId: 'a', start: 1 }] });
    assert.equal(trimmed.content, '1\n00:00:01,080 --> 00:00:01,980\nHello there.\n\n2\n00:00:05,000 --> 00:00:05,900\nGood morning.\n');
    const given = await mcp.call('voice_subtitles_at', { lines: [{ mediaId: 'a', start: 1, sourceIn: 0.1 }] });
    assert.match(String(given.content), /00:00:01,100 --> 00:00:02,000/, 'a sourceIn the placement returned wins');
    const named = await mcp.call('voice_subtitles_at', { lines: [{ mediaId: 'a', start: 1, speaker: 'Ravi' }], speakerLabels: true, format: 'vtt' });
    assert.match(String(named.content), /<v Ravi>/);
    const failed = async (args: Record<string, unknown>, pattern: RegExp) => { const answer = await mcp.call('voice_subtitles_at', args); assert.equal(answer.ok, false); assert.match(String(answer.message), pattern); };
    await failed({ lines: [] }, /Pass lines/);
    await failed({ lines: [{ mediaId: 'pic', start: 0 }] }, /not an audio clip/);
    await failed({ lines: [{ mediaId: 'quiet', start: 0 }] }, /no saved text/);
    await failed({ lines: [{ mediaId: 'a' }] }, /its start/);
  } finally {
    mcp.dispose();
  }
});

test('voice_check_speech compares what a transcription heard with what the clip was meant to say', async () => {
  const media = (id: string, prompt: string | undefined) => ({ id, type: 'audio', name: id + '.wav', url: id, source: 'generated', duration: 4, ...(prompt ? { prompt } : {}) }) as any;
  const { ctx } = createTestContext({ mediaItems: [media('good', 'Hello there, how are you today?'), media('bad', 'Hello there, how are you today?'), media('plain', undefined), { id: 'pic', type: 'image', name: 'pic', url: 'x', source: 'upload' } as any, media('tagged', 'Use [[NPX|N P X]] now. [pause 1s] Thanks.')] });
  const mcp = await createMcpHarness(ctx);
  const { setDubTranscriber } = await import('./voiceScriptFlowTools.ts');
  const heard: Record<string, string> = { good: 'hello there how are you today', bad: 'hello how you', tagged: 'use N P X now thanks' };
  setDubTranscriber(async (item) => ({ provider: 'elevenlabs', words: String(heard[item.id] || '').split(' ').filter(Boolean).map((text, index) => ({ text, start: index, end: index + 0.5 })) }));
  try {
    const refused = await mcp.call('voice_check_speech', { mediaId: 'good' });
    assert.equal(refused.ok, false);
    assert.match(String(refused.message), /confirm: true/);
    const good = await mcp.call('voice_check_speech', { mediaId: 'good', confirm: true });
    assert.deepEqual([good.score, good.verdict, good.summary], [1, 'ok', 'Heard 100%']);
    const bad = await mcp.call('voice_check_speech', { mediaId: 'bad', confirm: true });
    assert.equal(bad.verdict, 'bad');
    assert.deepEqual(bad.missing, ['there', 'are', 'today']);
    assert.equal(bad.heard, 'hello how you');
    const tagged = await mcp.call('voice_check_speech', { mediaId: 'tagged', confirm: true });
    assert.equal(tagged.verdict, 'ok', 'the spoken form of [[NPX|N P X]] is compared, and the pause is not a word');
    const failed = async (args: Record<string, unknown>, pattern: RegExp) => { const answer = await mcp.call('voice_check_speech', args); assert.equal(answer.ok, false); assert.match(String(answer.message), pattern); };
    await failed({ mediaId: 'missing', confirm: true }, /No media item/);
    await failed({ mediaId: 'pic', confirm: true }, /not an audio clip/);
    await failed({ mediaId: 'plain', confirm: true }, /no saved text/);
    const withText = await mcp.call('voice_check_speech', { mediaId: 'plain', text: 'hello there how are you today', confirm: true });
    assert.notEqual(withText.ok, false);
    assert.equal(withText.verdict, 'bad', 'the stand-in heard nothing for this clip');
  } finally {
    setDubTranscriber(null);
    mcp.dispose();
  }
});

test('scriptflow_split picks dialogue for a conversation and returns the speaker and mood of each turn', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const script = 'Meera (worried): Where is he?\nRavi: Do not worry.\nMeera: I will wait.';
    const auto = await mcp.call('scriptflow_split', { script });
    const scenes = auto.scenes as Array<{ speaker?: string; mood?: string; text: string }>;
    assert.deepEqual(scenes.map((scene) => [scene.speaker, scene.mood, scene.text]), [['Meera', 'worried', 'Where is he?'], ['Ravi', undefined, 'Do not worry.'], ['Meera', undefined, 'I will wait.']]);
    assert.equal((await mcp.call('scriptflow_split', { script, mode: 'paragraphs' })).count, 1, 'other modes still work as before');
    assert.equal((await mcp.call('scriptflow_split', { script, mode: 'dialogue' })).count, 3);
  } finally {
    mcp.dispose();
  }
});

test('voice_captions and voice_subtitles_at write ASS karaoke subtitles for a picture shape', async () => {
  const dubClip = { id: 'a', type: 'audio', name: 'a.wav', url: 'a', source: 'generated', duration: 2, prompt: 'Hello there.', wordTimingSource: 'edge', wordTimings: [{ text: 'Hello', start: 0, end: 0.4 }, { text: 'there.', start: 0.5, end: 0.9 }] } as any;
  const { ctx } = createTestContext({ mediaItems: [edgeClip(), dubClip] });
  const mcp = await createMcpHarness(ctx);
  try {
    const plain = await mcp.call('voice_captions', { mediaId: 'clip-1', format: 'ass' });
    assert.equal(plain.filename, 'Aria_Hello_there.ass');
    assert.match(String(plain.content), /PlayResX: 1920\nPlayResY: 1080/);
    assert.deepEqual(String(plain.content).split('\n').filter((line) => line.startsWith('Dialogue:')), [
      'Dialogue: 0,0:00:00.10,0:00:00.90,Default,,0,0,0,,{\\kf40}Hello {\\kf40}there.',
      'Dialogue: 0,0:00:02.00,0:00:03.20,Default,,0,0,0,,{\\kf30}This {\\kf20}is {\\kf70}timed.',
    ]);
    const tall = await mcp.call('voice_captions', { mediaId: 'clip-1', format: 'ass', speaker: 'Ravi', shape: '9:16' });
    assert.match(String(tall.content), /PlayResX: 1080\nPlayResY: 1920/);
    assert.match(String(tall.content), /Speaker 1,Ravi,0,0,0,,\{\\kf40\}Hello/);
    const noKaraoke = await mcp.call('voice_captions', { mediaId: 'clip-1', format: 'ass', karaoke: false });
    assert.doesNotMatch(String(noKaraoke.content), /\\kf/);
    assert.match(String(noKaraoke.content), /,,Hello there\.\n/);
    const dub = await mcp.call('voice_subtitles_at', { lines: [{ mediaId: 'a', start: 4, speaker: 'Ravi' }], format: 'ass', speakerLabels: true, shape: '1:1' });
    assert.equal(dub.filename, 'dub-subtitles.ass');
    assert.match(String(dub.content), /PlayResY: 1080/);
    assert.match(String(dub.content), /Dialogue: 0,0:00:04\.00,0:00:04\.90,Speaker 1,Ravi,0,0,0,,\{\\kf50\}Hello \{\\kf40\}there\./);
  } finally {
    mcp.dispose();
  }
});

test('voice_convert changes the voice of a clip with ElevenLabs, needs confirm, and keeps the original', async () => {
  const media = (id: string, type: string = 'audio') => ({ id, type, name: id + '.mp3', url: id, source: 'generated', duration: 4, prompt: 'Hello there.' }) as any;
  const { ctx } = createTestContext({ mediaItems: [media('clip'), media('pic', 'image')] });
  const mcp = await createMcpHarness(ctx);
  const { setVoiceConverter } = await import('./voiceScriptFlowTools.ts');
  const calls: unknown[] = [];
  setVoiceConverter(async (item, target, options) => {
    calls.push({ item: item.id, target, options });
    return { item: { id: 'changed-1', name: item.id + '_as_' + target.label + '.mp3', type: 'audio', url: 'changed', source: 'generated', duration: 4.1, wordTimings: [{ text: 'Hello', start: 0, end: 0.4 }] }, model: { id: 'eleven_multilingual_sts_v2', name: 'Multilingual' }, warning: options.language === 'gu' ? 'The model does not list gu.' : '' };
  });
  try {
    const refused = await mcp.call('voice_convert', { mediaId: 'clip', voiceId: 'eleven-meera' });
    assert.equal(refused.ok, false);
    assert.match(String(refused.message), /confirm: true/);
    assert.equal(calls.length, 0, 'nothing was sent');
    const done = await mcp.call('voice_convert', { mediaId: 'clip', voiceId: ' eleven-meera ', voiceName: 'Meera', language: 'hi', confirm: true });
    assert.deepEqual([done.mediaId, done.name, done.from, done.voiceId, done.model, done.wordTimings, done.warning], ['changed-1', 'clip_as_Meera.mp3', 'clip', 'eleven-meera', 'eleven_multilingual_sts_v2', 1, undefined]);
    assert.deepEqual(calls[0], { item: 'clip', target: { voiceId: 'eleven-meera', label: 'Meera' }, options: { removeBackgroundNoise: false, language: 'hi' } });
    assert.ok(ctx.getState().mediaItems.some((entry) => entry.id === 'changed-1'), 'the new clip is in the Media Bin');
    assert.ok(ctx.getState().mediaItems.some((entry) => entry.id === 'clip'), 'the original stays');
    const warned = await mcp.call('voice_convert', { mediaId: 'clip', voiceId: 'v', language: 'gu', removeBackgroundNoise: true, confirm: true });
    assert.equal(warned.warning, 'The model does not list gu.');
    assert.deepEqual((calls[1] as any).options, { removeBackgroundNoise: true, language: 'gu' });
    const failed = async (args: Record<string, unknown>, pattern: RegExp) => { const answer = await mcp.call('voice_convert', args); assert.equal(answer.ok, false); assert.match(String(answer.message), pattern); };
    await failed({ mediaId: 'missing', voiceId: 'v', confirm: true }, /No media item/);
    await failed({ mediaId: 'pic', voiceId: 'v', confirm: true }, /not an audio clip/);
    await failed({ mediaId: 'clip', voiceId: '  ', confirm: true }, /voiceId/);
  } finally {
    setVoiceConverter(null);
    mcp.dispose();
  }
});

test('voice_script_check lists the mood and speed of each line, and warns about a mood it does not know', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const result = await mcp.call('voice_script_check', { text: '[mood: sad] One.\nTwo.\n[speed: 1.2] [whispering] Three.\n[mood: mysterious] Four.' });
    assert.equal(result.linesWithMoodOrSpeed, 3);
    assert.match(String(result.summary), /3 lines with a mood or speed/);
    const lines = result.lines as Array<{ line: number; delivery?: unknown }>;
    assert.deepEqual(lines.map((entry) => [entry.line, entry.delivery]), [[1, { mood: 'sad' }], [2, undefined], [3, { mood: 'whispering', speed: 1.2 }], [4, { mood: 'mysterious' }]]);
    assert.deepEqual((result.warnings as Array<{ line: number; message: string }>).map((entry) => entry.line), [4]);
    assert.match(String((result.warnings as Array<{ message: string }>)[0].message), /"mysterious" is not a mood the editor knows/);
    assert.equal(result.shownText, 'One.\nTwo.\nThree.\nFour.');
  } finally {
    mcp.dispose();
  }
});

test('voice_subtitles_at refuses a start that is Infinity', async () => {
  const { ctx } = createTestContext({ mediaItems: [{ id: 'a', type: 'audio', name: 'a.wav', url: 'a', source: 'generated', duration: 2, prompt: 'Hello there.' } as any] });
  const mcp = await createMcpHarness(ctx);
  try {
    const answer = await mcp.call('voice_subtitles_at', { lines: [{ mediaId: 'a', start: Number.POSITIVE_INFINITY }] });
    assert.equal(answer.ok, false);
    assert.match(String(answer.message), /its start/);
  } finally {
    mcp.dispose();
  }
});

test('pronunciation entries for a language or a voice are kept by the tools and used by the voice they name', async () => {
  const restore = withMemoryStorage();
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const set = await mcp.call('voice_pronunciations_set', { mode: 'replace', entries: [
      { write: 'Meera', say: 'મીરા', language: 'Gujarati' },
      { write: 'Meera', say: 'Mee-ra', voice: 'en-US-AriaNeural' },
      { write: 'Om', say: 'Aum' },
      { write: 'Lost', say: 'x', language: 'not a language!' },
    ] });
    assert.equal(set.count, 3, 'an unreadable language leaves the entry out');
    const read = await mcp.call('voice_pronunciations_get', {});
    assert.deepEqual(read.entries, [{ write: 'Meera', say: 'મીરા', language: 'gu' }, { write: 'Meera', say: 'Mee-ra', voice: 'en-US-AriaNeural' }, { write: 'Om', say: 'Aum' }]);
    assert.equal(voiceSpeakText('Meera, Om'), 'Meera, Aum');
    assert.equal(voiceSpeakText('Meera, Om', true, 'en-US-AriaNeural'), 'Mee-ra, Aum');
    assert.equal(voiceSpeakText('Meera, Om', true, 'gu-IN-DhwaniNeural'), 'મીરા, Aum');
    assert.equal(voiceSpeakText('નમસ્તે Meera', true, 'some-elevenlabs-id'), 'નમસ્તે મીરા', 'the letters of the text give the language of a voice that has none in its name');
    assert.equal(voiceSpeakText('Meera', false, 'gu-IN-DhwaniNeural'), 'Meera');
    assert.equal((await mcp.call('voice_pronunciations_set', { remove: ['MEERA'] })).count, 1, 'a word is removed in every scope');
  } finally {
    mcp.dispose();
    restore();
  }
});

test('voice_dub_fit plans the speed and the quiet of each line, and voice_dialogue_place and voice_subtitles_at take the speed', async () => {
  const { ctx, state } = createTestContext({ mediaItems: [
    { id: 'l1', type: 'audio', name: 'l1.wav', url: 'l1', source: 'generated', duration: 5.4, prompt: 'Hello there my friend.', wordTimings: [{ text: 'Hello', start: 0, end: 2.7 }, { text: 'there', start: 2.7, end: 5.4 }], wordTimingSource: 'edge' } as any,
  ] });
  const mcp = await createMcpHarness(ctx);
  try {
    const lines = [{ start: 0, end: 3, seconds: 5.4 }, { start: 5, end: 8, seconds: 2 }];
    const left = await mcp.call('voice_dub_fit', { lines, mode: 'leave' });
    assert.equal(left.lines[0].verdict, 'long');
    const gap = await mcp.call('voice_dub_fit', { lines });
    assert.equal(gap.mode, 'gap');
    assert.equal(gap.lines[0].verdict, 'tight', '5.4 s in 4.9 s is still 10% over: not enough room');
    const fit = await mcp.call('voice_dub_fit', { lines, mode: 'speed', origin: 20 });
    assert.deepEqual([fit.lines[0].speed, fit.lines[0].start, fit.sped, fit.stillLong], [1.11, 20, 1, 0]);
    assert.ok(fit.lines[0].end <= 24.9 + 1e-9);
    const crowded = [{ start: 0, end: 1, seconds: 1.6 }, { start: 1.2, end: 3, seconds: 1 }];
    assert.equal((await mcp.call('voice_dub_fit', { lines: crowded, mode: 'speed', maxSpeed: 1.5 })).lines[0].speed, 1.46);
    assert.equal((await mcp.call('voice_dub_fit', { lines: crowded, mode: 'speed' })).lines[0].speed, 1.15, 'the default top speed');

    const placed = await mcp.call('voice_dialogue_place', { lines: [{ mediaId: 'l1', speaker: 'Ravi', start: 20, speed: fit.lines[0].speed }], levelSpeakers: false });
    assert.equal(placed.placed, 1);
    const clip = state.timelineClips.find((entry: any) => entry.mediaId === 'l1')!;
    assert.deepEqual([clip.speed, clip.duration], [1.11, 5.4]);
    assert.ok(Math.abs(clip.end - (20 + 5.4 / 1.11)) < 1e-6);

    const subtitles = await mcp.call('voice_subtitles_at', { lines: [{ mediaId: 'l1', start: 0, speed: 2 }], format: 'words' });
    const words = JSON.parse(subtitles.content);
    assert.deepEqual(words.slice(0, 2).map((word: any) => word.end), [1.35, 2.7], 'the two timed words come twice as soon');

    for (const bad of [{ lines: [] }, { lines: [{ start: 0, end: 1 }] }, { lines: [{ start: -1, end: 1, seconds: 1 }] }, { lines: [{ start: 0, end: Number.NaN, seconds: 1 }] }]) {
      const answer = await mcp.call('voice_dub_fit', bad);
      assert.equal(answer.ok, false, JSON.stringify(bad));
    }
  } finally {
    mcp.dispose();
  }
});

test('voice_script_check says how Gemini would be told to say each line with a mood or a speed', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const result = await mcp.call('voice_script_check', { text: ['[mood: very sad] Please stay.', 'Plain line.', '[speed: 1.3] Quickly now.', '[mood: mysterious] Hmm.'].join(String.fromCharCode(10)) });
    const byLine = (line: number) => result.lines.find((entry: any) => entry.line === line);
    assert.equal(byLine(1).geminiStyle, 'very sadly');
    assert.equal(byLine(2).geminiStyle, undefined);
    assert.equal(byLine(3).geminiStyle, 'quickly');
    assert.equal(byLine(4).geminiStyle, undefined, 'a mood the editor does not know tells Gemini nothing');
  } finally {
    mcp.dispose();
  }
});

test('voice_self_test tries the engines that are set up, asks before spending credits, and says why the others were not tried', async () => {
  const { setSelfTestRunner } = await import('./voiceScriptFlowTools.ts');
  const calls: Array<{ engines: string[]; language: string; hearBack: boolean; page: { engine: string; voice: string } }> = [];
  const probe = (engine: string, ready: boolean, paid: boolean, why?: string) => ({ engine, label: engine.toUpperCase(), ready, paid, ...(why ? { why } : {}) });
  setSelfTestRunner({
    probe: () => [probe('edge', true, false), probe('azure', false, true, 'Add your Azure Speech key and region first.'), probe('gemini', true, true), probe('elevenlabs', true, true)] as any,
    run: async (engines, language, hearBack, page) => {
      calls.push({ engines, language, hearBack, page });
      return engines.map((engine) => ({
        engine, label: engine.toUpperCase(), voice: 'v', language, text: 'Hello!', problems: [], ...(engine === 'gemini' ? { verdict: 'check', problems: ['The voice is very quiet (-40 dB).'] } : engine === 'elevenlabs' ? { verdict: 'failed', error: 'ElevenLabs rejected the API key (401)' } : { verdict: 'working' }),
        latencySeconds: 1, audioSeconds: 5, speechSeconds: 4.5,
      })) as any;
    },
  });
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    // A free engine alone needs no confirmation.
    const free = await mcp.call('voice_self_test', { engines: ['edge'] });
    assert.deepEqual([free.working, free.toCheck, free.failed, free.notTried], [1, 0, 0, 0]);
    assert.deepEqual(calls[0], { engines: ['edge'], language: 'en', hearBack: false, page: { engine: '', voice: '' } });
    // The default is every engine that is set up, and it spends credits, so it asks first.
    const refused = await mcp.call('voice_self_test', {});
    assert.equal(refused.ok, false);
    assert.match(String(refused.message), /A self-test with Gemini voices, ElevenLabs \(one short line each\)/);
    assert.equal(calls.length, 1, 'nothing was called');
    const all = await mcp.call('voice_self_test', { confirm: true, language: 'hi', elevenLabsVoiceId: ' abc123 ' });
    assert.deepEqual(calls[1], { engines: ['edge', 'gemini', 'elevenlabs'], language: 'hi', hearBack: false, page: { engine: 'elevenlabs', voice: 'abc123' } });
    assert.deepEqual([all.working, all.toCheck, all.failed, all.notTried], [1, 1, 1, 0]);
    assert.deepEqual(all.results.map((result: any) => result.engine), ['edge', 'gemini', 'elevenlabs']);
    assert.match(all.report, /GEMINI \(v, hi\): CHECK/);
    assert.match(all.summary.join('\n'), /ELEVENLABS: failed\. ElevenLabs rejected the API key \(401\)/);
    // An engine asked for that is not set up is reported with its reason and not called; names that are not engines are ignored.
    const partly = await mcp.call('voice_self_test', { engines: ['azure', 'edge', 'nonsense'], language: 'klingon' });
    assert.deepEqual(partly.results.map((result: any) => [result.engine, result.verdict]), [['edge', 'working'], ['azure', 'skipped']]);
    assert.match(partly.results[1].note, /Azure Speech key and region/);
    assert.deepEqual([calls[2].engines, calls[2].language], [['edge'], 'en']);
    assert.equal(partly.notTried, 1);
    // Playing back to a transcription can spend credits too, even with a free engine.
    assert.equal((await mcp.call('voice_self_test', { engines: ['edge'], hearBack: true })).ok, false);
    assert.equal((await mcp.call('voice_self_test', { engines: ['edge'], hearBack: true, confirm: true })).working, 1);
    assert.equal(calls[calls.length - 1].hearBack, true);
    // Nothing is set up: nothing to run.
    setSelfTestRunner({ probe: () => [probe('edge', false, false, 'Edge neural voices (free) need the desktop app.')] as any, run: async () => { throw new Error('must not run'); } });
    const none = await mcp.call('voice_self_test', {});
    assert.deepEqual([none.results.length, none.working], [0, 0]);
    const named = await mcp.call('voice_self_test', { engines: ['edge'] });
    assert.deepEqual([named.notTried, named.results[0].verdict], [1, 'skipped']);
  } finally {
    mcp.dispose();
    setSelfTestRunner(null);
  }
});

test('voice_clean adds a cleaned clip to the Media Bin, passes the options, and refuses what it cannot clean', async () => {
  const { setVoiceCleaner } = await import('./voiceScriptFlowTools.ts');
  const seen: Array<Record<string, unknown>> = [];
  setVoiceCleaner(async (item, options) => {
    seen.push(options);
    return { item: { id: 'clean-1', name: 'a_clean.wav', type: 'audio', url: 'data:clean', duration: item.duration, source: 'generated' }, report: { hum: [{ frequency: 50, aboveBackgroundDb: 30 }] }, summary: 'rumble below 80 Hz removed, 50 Hz hum notched (1 line).' };
  });
  const { ctx, state } = createTestContext({ mediaItems: [
    { id: 'a', type: 'audio', name: 'a.wav', url: 'data:a', source: 'generated', duration: 4 } as any,
    { id: 'v', type: 'video', name: 'v.mp4', url: 'data:v', source: 'generated', duration: 4 } as any,
  ] });
  const mcp = await createMcpHarness(ctx);
  try {
    const answer = await mcp.call('voice_clean', { mediaId: 'a' });
    assert.equal(answer.mediaId, 'clean-1');
    assert.match(answer.summary, /50 Hz hum notched/);
    assert.deepEqual(seen[0], { targetLufs: -16 });
    assert.ok(state.mediaItems.some((item: any) => item.id === 'clean-1'), 'the cleaned clip is in the Media Bin');
    assert.ok(state.mediaItems.some((item: any) => item.id === 'a'), 'and the original is left');
    await mcp.call('voice_clean', { mediaId: 'a', highPassHz: 120, hum: false, targetLufs: -20 });
    assert.deepEqual(seen[1], { highPassHz: 120, hum: false, targetLufs: -20 });
    await mcp.call('voice_clean', { mediaId: 'a', level: false, highPassHz: 9999, targetLufs: -3 });
    assert.deepEqual(seen[2], { highPassHz: 300, targetLufs: null }, 'level off wins, and a corner is kept to 300 Hz');
    await mcp.call('voice_clean', { mediaId: 'a', targetLufs: 5 });
    assert.deepEqual(seen[3], { targetLufs: -6 }, 'a target is kept within -40 to -6');
    assert.equal((await mcp.call('voice_clean', { mediaId: 'v' })).ok, false, 'a video is not an audio clip');
    assert.equal((await mcp.call('voice_clean', { mediaId: 'nope' })).ok, false);
    assert.equal(seen.length, 4);
  } finally {
    mcp.dispose();
    setVoiceCleaner(null);
  }
});

test('voice_script_check says which audio tags an Eleven v3 voice would be sent for each line', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const text = ['[mood: very sad] Please stay.', 'Plain line.', '[speed: 1.3] Quickly now.', '[mood: whispering] [mood: tired] Hush.'].join(String.fromCharCode(10));
    const result = await mcp.call('voice_script_check', { text });
    const byLine = (line: number) => result.lines.find((entry: any) => entry.line === line);
    assert.equal(byLine(1).elevenV3Tags, '[very sad]');
    assert.equal(byLine(2).elevenV3Tags, undefined);
    assert.equal(byLine(3).elevenV3Tags, '[quickly]');
    assert.equal(byLine(4).elevenV3Tags, '[whispers] [tired]');
  } finally {
    mcp.dispose();
  }
});

test('voice_account reports the plan for free, says whether a batch fits, and says plainly when ElevenLabs cannot be asked', async () => {
  const { setAccountReader } = await import('./voiceScriptFlowTools.ts');
  const { parseSubscription, AccountError } = await import('../../services/elevenLabsAccount.ts');
  const subscription = (changes: Record<string, unknown> = {}) => parseSubscription({
    tier: 'starter', status: 'active', character_count: 1_580, character_limit: 10_000, can_extend_character_limit: false, max_credit_limit_extension: 0,
    next_character_count_reset_unix: Date.UTC(2026, 11, 3) / 1000, voice_slots_used: 10, voice_limit: 10, can_extend_voice_limit: false,
    can_use_instant_voice_cloning: true, ...changes,
  });
  let facts = subscription();
  let refuse = false;
  setAccountReader(async () => { if (refuse) throw new AccountError('Add your ElevenLabs key in Settings first.'); return facts; });
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const plain = await mcp.call('voice_account', {});
    assert.equal(plain.facts.left, 8_420);
    assert.match(plain.summary, /^starter plan, active: 8,420 of 10,000 characters left/);
    assert.equal(plain.characters, undefined, 'no advice unless asked');
    assert.equal(plain.clone, undefined);
    const fits = await mcp.call('voice_account', { characters: 4_000, clone: true });
    assert.equal(fits.characters.level, 'ok');
    assert.equal(fits.characters.asked, 4_000);
    assert.match(fits.clone, /All 10 voice slots/, 'every slot is used here');
    const over = await mcp.call('voice_account', { characters: 9_500 });
    assert.equal(over.characters.level, 'over');
    assert.equal((await mcp.call('voice_account', { characters: -3 })).characters, undefined, 'a negative number is not a size');
    facts = subscription({ voice_slots_used: 3 });
    assert.match((await mcp.call('voice_account', { clone: true })).clone, /Nothing in the account says/);
    refuse = true;
    const failed = await mcp.call('voice_account', {});
    assert.equal(failed.ok, false);
    assert.match(String(failed.message), /Add your ElevenLabs key in Settings first/);
  } finally {
    mcp.dispose();
    setAccountReader(null);
  }
});

test('voice_script_check lists sound cues, and says whether the model would be sent them', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const text = ['Well [sighs] fine.', 'Plain line.', '[laughs] Ha. [voice: x] Ok.'].join(String.fromCharCode(10));
    const without = await mcp.call('voice_script_check', { text });
    assert.equal(without.soundCues, 2);
    assert.equal(without.soundCuesSent, false);
    assert.ok(without.warnings.some((entry: any) => /sighs/.test(entry.message)), 'for a voice without cues it is an unknown tag, as before');
    const v3 = await mcp.call('voice_script_check', { text, model: 'eleven_v3' });
    assert.equal(v3.soundCuesSent, true);
    assert.match(v3.summary, /2 sound cues/);
    assert.ok(!v3.warnings.some((entry: any) => /sighs|laughs/.test(entry.message)), 'a voice that acts on cues is not warned about them');
    assert.ok(v3.warnings.some((entry: any) => /voice: x/.test(entry.message)), 'a tag with a colon is still unknown');
    const byLine = (line: number) => v3.lines.find((entry: any) => entry.line === line);
    assert.deepEqual(byLine(1).soundCues, ['sighs']);
    assert.equal(byLine(2).soundCues, undefined);
    assert.deepEqual(byLine(3).soundCues, ['laughs']);
    const older = await mcp.call('voice_script_check', { text, model: 'eleven_multilingual_v2' });
    assert.equal(older.soundCuesSent, false);
  } finally {
    mcp.dispose();
  }
});

test('voice_dialogue_place cuts the quiet round each line, and the gaps are measured from the speech', async () => {
  const quiet = (id: string, seconds: number, runs: Array<{ start: number; end: number }>) => ({ id, type: 'audio', name: id + '.wav', url: id, source: 'generated', duration: seconds, speechRuns: runs }) as any;
  const { ctx, state } = createTestContext({ mediaItems: [quiet('q1', 3, [{ start: 0.5, end: 2 }]), quiet('q2', 3, [{ start: 0.4, end: 2.4 }]), audio('plain', 2)] });
  const mcp = await createMcpHarness(ctx);
  try {
    const result = await mcp.call('voice_dialogue_place', { levelSpeakers: false, lines: [{ mediaId: 'q1', speaker: 'Ravi' }, { mediaId: 'q2', speaker: 'Meera' }, { mediaId: 'plain', speaker: 'Ravi' }] });
    assert.equal(result.trimmedLines, 2, 'the clip with no speech map is placed whole');
    assert.equal(result.quietCutSeconds, 1.34 + 0.84);
    assert.match(result.trim, /2 of 3 lines/);
    const lines = result.lines as Array<{ start: number; end: number; sourceIn?: number; length?: number; gapBefore: number }>;
    assert.deepEqual([lines[0].sourceIn, lines[0].length], [0.42, 1.66]);
    assert.equal(lines[0].end, 1.66, 'the first line takes only its speech');
    assert.ok(Math.abs(lines[1].gapBefore - 0.35) < 0.05, 'the turn gap follows the speech: ' + lines[1].gapBefore);
    assert.equal(lines[2].sourceIn, undefined);
    const clips = state.timelineClips.filter((clip: any) => String(clip.id).startsWith('dlg-')) as any[];
    assert.deepEqual(clips.map((clip) => [clip.mediaId, clip.sourceIn, clip.sourceOut]), [['q1', 0.42, 2.08], ['q2', 0.32, 2.48], ['plain', 0, 2]]);
    // Asked not to, every clip is placed whole.
    const whole = await mcp.call('voice_dialogue_place', { levelSpeakers: false, trim: false, lines: [{ mediaId: 'q1', speaker: 'Ravi' }, { mediaId: 'q2', speaker: 'Meera' }] });
    assert.equal(whole.trimmedLines, undefined);
    assert.equal((whole.lines as any[])[0].end - (whole.lines as any[])[0].start, 3);
  } finally {
    mcp.dispose();
  }
});

test('voice_speak takes the ElevenLabs voice settings, and paid use still needs confirm', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const speak = mcp.list().find((tool) => tool.name === 'voice_speak');
    const properties = (speak?.inputSchema as { properties?: Record<string, { type?: string; properties?: Record<string, unknown> }> }).properties || {};
    assert.equal(properties.elevenSettings?.type, 'object');
    assert.deepEqual(Object.keys(properties.elevenSettings?.properties || {}), ['speed', 'stability', 'similarity', 'style', 'speakerBoost']);
    const refused = await mcp.call('voice_speak', { text: 'Hello', engine: 'elevenlabs', voice: 'abc', elevenSettings: { stability: 0.3 } });
    assert.equal(refused.ok, false);
    assert.match(String(refused.message), /confirm: true/);
  } finally {
    mcp.dispose();
  }
});

test('voice_direct_line turns a direction into the mood and speed of lines, and leaves the rest alone', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    assert.ok(mcp.list().some((tool) => tool.name === 'voice_direct_line'));
    const text = ['Ravi: Get out.', '[pause 1s]', 'Meera (calm): Please.'].join(String.fromCharCode(10));
    const result = await mcp.call('voice_direct_line', { text, direction: 'angrier and faster' });
    assert.equal(result.understood, true);
    assert.equal(result.changed, true);
    assert.deepEqual(result.text.split('\n'), ['Ravi: [mood: angry] [speed: 1.15] Get out.', '[pause 1s]', 'Meera (angry): [speed: 1.15] Please.']);
    assert.deepEqual(result.lines.map((entry: any) => [entry.line, entry.changed, entry.skipped ?? entry.after]), [[1, true, 'angry, speed 1.15×'], [2, false, 'no words to direct'], [3, true, 'angry, speed 1.15×']]);
    assert.equal(result.lines[2].before, 'calm');
    assert.equal(result.askedProvider, false);
    // Some lines only.
    const some = await mcp.call('voice_direct_line', { text, direction: 'sad', lines: [3] });
    assert.deepEqual(some.text.split('\n'), ['Ravi: Get out.', '[pause 1s]', 'Meera (sad): Please.'], 'a mood said by itself is what the line is now');
    assert.equal(some.lines.length, 1);
    // Words nobody understood change nothing and come back.
    const lost = await mcp.call('voice_direct_line', { text, direction: 'xyzzy plugh' });
    assert.equal(lost.understood, false);
    assert.equal(lost.changed, false);
    assert.equal(lost.text, text);
    assert.deepEqual(lost.unknown, ['xyzzy', 'plugh']);
    // Bad input.
    const badLines = await mcp.call('voice_direct_line', { text, direction: 'sad', lines: [0, 99] });
    assert.equal(badLines.ok, false);
    assert.match(String(badLines.message), /between 1 and 3/);
    assert.equal((await mcp.call('voice_direct_line', { text, direction: '' })).ok, false);
  } finally {
    mcp.dispose();
  }
});

test('voice_direct_line asks the text provider only when asked to, keeps its answer to known moods and speeds, and says when it cannot read it', async () => {
  const { setDirectionAsker } = await import('./voiceScriptFlowTools.ts');
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  const questions: string[] = [];
  let answer = 'mood: very sad, mysterious; speed: 0.9';
  setDirectionAsker(async (prompt) => { questions.push(prompt); return answer; });
  try {
    const text = ['Ravi: Get out.', 'Meera: Please.'].join(String.fromCharCode(10));
    const without = await mcp.call('voice_direct_line', { text, direction: 'xyzzy plugh' });
    assert.equal(without.understood, false);
    assert.equal(questions.length, 0, 'the provider is not asked unless useProvider is true');
    const asked = await mcp.call('voice_direct_line', { text, direction: 'xyzzy plugh', useProvider: true, confirm: true });
    assert.equal(asked.askedProvider, true);
    assert.equal(asked.understood, true);
    assert.deepEqual(asked.text.split('\n'), ['Ravi: [mood: very sad] [speed: 0.9] Get out.', 'Meera: [mood: very sad] [speed: 0.9] Please.'], 'mysterious is no mood and is dropped');
    assert.equal(questions.length, 1);
    assert.match(questions[0], /Direction: xyzzy plugh/);
    assert.ok(!questions[0].includes('Get out'), 'the line is never sent');
    // A note the grammar understands never reaches the provider.
    await mcp.call('voice_direct_line', { text, direction: 'sad', useProvider: true, confirm: true });
    assert.equal(questions.length, 1);
    // A plain answer makes the line plain.
    answer = 'mood: none; speed: none';
    const plain = await mcp.call('voice_direct_line', { text: 'Ravi (sad): Hi.', direction: 'xyzzy', useProvider: true, confirm: true });
    assert.equal(plain.text, 'Ravi: Hi.');
    // An answer that is no answer.
    answer = 'I am sorry, I cannot help.';
    const unreadable = await mcp.call('voice_direct_line', { text, direction: 'xyzzy', useProvider: true, confirm: true });
    assert.equal(unreadable.ok, false);
    assert.match(String(unreadable.message), /could not be read/);
  } finally {
    mcp.dispose();
    setDirectionAsker(null);
  }
});

test('voice_script_check counts comment lines and leaves them out of what is shown', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const text = ['Hello there.', '// slower here, she is crying', '// and a pause after', 'Bye now.'].join(String.fromCharCode(10));
    const result = await mcp.call('voice_script_check', { text });
    assert.equal(result.comments, 2);
    assert.equal(result.usesDirectives, true);
    assert.match(result.summary, /2 comment lines/);
    assert.equal(result.shownText, ['Hello there.', '', '', 'Bye now.'].join(String.fromCharCode(10)));
    assert.deepEqual(result.lines.map((entry: any) => entry.line), [1, 4], 'the comment lines are not lines to speak');
    assert.equal((await mcp.call('voice_script_check', { text: 'Just words.' })).comments, undefined);
  } finally {
    mcp.dispose();
  }
});

test('voice_direct_line directs every line of one speaker, and reads a note in Hindi or Gujarati', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const text = ['Ravi: Get out.', 'Meera: Please.', 'Ravi: Now.', 'and more'].join(String.fromCharCode(10));
    const hindi = await mcp.call('voice_direct_line', { text, direction: 'बहुत उदास', speaker: 'Ravi' });
    assert.equal(hindi.understood, true);
    assert.deepEqual(hindi.text.split('\n'), ['Ravi: [mood: very sad] Get out.', 'Meera: Please.', 'Ravi: [mood: very sad] Now.', '[mood: very sad] and more'], 'the unnamed line after Ravi is Ravi\'s');
    assert.deepEqual(hindi.lines.map((entry: any) => entry.line), [1, 3, 4]);
    const some = await mcp.call('voice_direct_line', { text, direction: 'ખૂબ ગુસ્સામાં', speaker: 'Ravi', lines: [1, 2] });
    assert.deepEqual(some.text.split('\n'), ['Ravi: [mood: very angry] Get out.', 'Meera: Please.', 'Ravi: Now.', 'and more'], 'only the lines of the speaker among those asked for');
    const nobody = await mcp.call('voice_direct_line', { text, direction: 'sad', speaker: 'Nobody' });
    assert.equal(nobody.ok, false);
    assert.match(String(nobody.message), /No line of the speaker "Nobody"/);
    const notTheirs = await mcp.call('voice_direct_line', { text, direction: 'sad', speaker: 'Meera', lines: [1] });
    assert.equal(notTheirs.ok, false);
    assert.match(String(notTheirs.message), /None of those lines is said by "Meera"/);
  } finally {
    mcp.dispose();
  }
});

const castFixture = (): any[] => [
  { id: 'c1', type: 'character', name: 'Ravi Sharma', description: '', prompt: '', imageUrl: null, voiceProfile: { engine: 'edge', voice: 'hi-IN-MadhurNeural', rate: 5, pitch: 0, volume: 0, lockedAt: '2026-01-01T00:00:00.000Z' } },
  { id: 'c2', type: 'character', name: 'Meera', description: '', prompt: '', imageUrl: null },
  { id: 'c3', type: 'character', name: 'Meera Rao', description: '', prompt: '', imageUrl: null },
  { id: 'c4', type: 'character', name: 'Asha', description: '', prompt: '', imageUrl: null, voiceProfile: {
    engine: 'elevenlabs', voice: 'abc123', rate: 0, pitch: 0, volume: 0, lockedAt: '2026-01-01T00:00:00.000Z',
    clone: { provider: 'elevenlabs', voiceId: 'abc123', sampleCount: 3, sampleSeconds: 40, requiresVerification: false, libraryMatch: false },
    consent: { basis: 'own', at: '2026-01-01T00:00:00.000Z' },
  } },
  { id: 'c5', type: 'character', name: 'Kiran', description: '', prompt: '', imageUrl: null, voiceProfile: {
    engine: 'elevenlabs', voice: 'zzz', rate: 0, pitch: 0, volume: 0, lockedAt: '2026-01-01T00:00:00.000Z',
    clone: { provider: 'elevenlabs', voiceId: 'zzz', sampleCount: 1, sampleSeconds: 10, requiresVerification: true, libraryMatch: false },
  } },
  { id: 'e1', type: 'environment', name: 'Fishing boat', description: '', prompt: '', imageUrl: null },
];

test('voice_characters_list shows each character and the voice it is locked to, in words, with no voice ids', async () => {
  const { ctx } = createTestContext({ extras: { references: castFixture() } as never });
  const mcp = await createMcpHarness(ctx);
  try {
    const result = await mcp.call('voice_characters_list', {});
    assert.equal(result.characters, 5, 'the boat is not a character');
    assert.equal(result.locked, 3);
    const byName = (name: string) => result.voices.find((entry: any) => entry.name === name);
    assert.match(byName('Ravi Sharma').voice, /Edge · Madhur \(speed \+5%\)/);
    assert.equal(byName('Meera').locked, false);
    assert.equal(byName('Asha').cloned, true);
    assert.match(byName('Asha').consent, /own/i);
    assert.match(byName('Kiran').unusable, /verif/i);
    assert.ok(!JSON.stringify(result).includes('abc123'), 'a voice id is never shown');
  } finally {
    mcp.dispose();
  }
});

test('voice_character_voice_set locks, replaces and clears a voice, keeps a clone\'s record only with its own voice, and never creates one', async () => {
  const { ctx, state } = createTestContext({ extras: { references: castFixture() } as never });
  const mcp = await createMcpHarness(ctx);
  const profileOf = (id: string) => (state.extras as any).references.find((entry: any) => entry.id === id).voiceProfile;
  try {
    // A character with no voice: the first word of the name is enough when only one fits.
    const set = await mcp.call('voice_character_voice_set', { character: 'Ravi', engine: 'edge', voice: 'hi-IN-SwaraNeural', rate: 12 });
    assert.equal(set.locked, true);
    assert.match(set.voice, /Edge · Swara \(speed \+12%\)/);
    assert.equal(set.note, 'The earlier voice was replaced.');
    assert.deepEqual([profileOf('c1').engine, profileOf('c1').voice, profileOf('c1').rate], ['edge', 'hi-IN-SwaraNeural', 12]);
    const fresh = await mcp.call('voice_character_voice_set', { character: 'c2', engine: 'edge', voice: 'en-US-AriaNeural' });
    assert.equal(fresh.locked, true);
    assert.equal(fresh.note, undefined);
    assert.equal(profileOf('c2').clone, undefined);
    assert.equal(profileOf('c2').consent, undefined, 'an agent never records consent');
    // The same voice again keeps its clone and consent; another voice does not.
    const same = await mcp.call('voice_character_voice_set', { character: 'Asha', engine: 'elevenlabs', voice: 'abc123', rate: 0 });
    assert.match(same.note, /clone or design record was kept/);
    assert.ok(profileOf('c4').clone && profileOf('c4').consent);
    const other = await mcp.call('voice_character_voice_set', { character: 'Asha', engine: 'elevenlabs', voice: 'another-id', model: 'eleven_v3' });
    assert.equal(other.locked, true);
    assert.equal(profileOf('c4').clone, undefined, 'the record of a clone belongs to that voice');
    assert.equal(profileOf('c4').consent, undefined);
    assert.equal(profileOf('c4').model, 'eleven_v3');
    // Unlock.
    const cleared = await mcp.call('voice_character_voice_set', { character: 'Ravi Sharma', clear: true });
    assert.equal(cleared.locked, false);
    assert.equal(profileOf('c1'), undefined);
    assert.equal((await mcp.call('voice_character_voice_set', { character: 'Meera Rao', clear: true })).note, 'It had no locked voice.');
    // Numbers are kept in range.
    await mcp.call('voice_character_voice_set', { character: 'Meera Rao', engine: 'edge', voice: 'en-US-AriaNeural', rate: 900, pitch: -900, volume: 500 });
    assert.deepEqual([profileOf('c3').rate, profileOf('c3').pitch, profileOf('c3').volume], [100, -50, 50]);
  } finally {
    mcp.dispose();
  }
});

test('voice_character_voice_set refuses what it cannot do, and says which characters there are', async () => {
  const { ctx, state } = createTestContext({ extras: { references: castFixture() } as never });
  const mcp = await createMcpHarness(ctx);
  try {
    const unknown = await mcp.call('voice_character_voice_set', { character: 'Nobody', engine: 'edge' });
    assert.equal(unknown.ok, false);
    assert.match(String(unknown.message), /There is no single character "Nobody".*Ravi Sharma, Meera, Meera Rao, Asha, Kiran/);
    assert.equal((await mcp.call('voice_character_voice_set', { character: 'Fishing boat', engine: 'edge' })).ok, false, 'a boat is not a character');
    assert.equal((await mcp.call('voice_character_voice_set', { character: 'Ravi' })).ok, false, 'no engine');
    const noId = await mcp.call('voice_character_voice_set', { character: 'Ravi', engine: 'elevenlabs' });
    assert.equal(noId.ok, false);
    assert.match(String(noId.message), /voice id is empty/);
    assert.equal((state.extras as any).references.find((entry: any) => entry.id === 'c1').voiceProfile.voice, 'hi-IN-MadhurNeural', 'nothing was changed by the refusals');
  } finally {
    mcp.dispose();
  }
});

test('voice_speak can speak as a character, and only as one that has a voice that can be used', async () => {
  const { ctx } = createTestContext({ extras: { references: castFixture() } as never });
  const mcp = await createMcpHarness(ctx);
  try {
    const speak = mcp.list().find((tool) => tool.name === 'voice_speak');
    assert.equal(((speak?.inputSchema as any).properties || {}).character?.type, 'string');
    const unknown = await mcp.call('voice_speak', { text: 'Hello', character: 'Nobody' });
    assert.match(String(unknown.message), /There is no character "Nobody"/);
    const none = await mcp.call('voice_speak', { text: 'Hello', character: 'Meera' });
    assert.match(String(none.message), /Meera has no locked voice yet/);
    const waiting = await mcp.call('voice_speak', { text: 'Hello', character: 'Kiran' });
    assert.match(String(waiting.message), /Kiran: ElevenLabs wants this cloned voice verified/);
    const both = await mcp.call('voice_speak', { text: 'Hello', character: 'Asha', engine: 'edge' });
    assert.match(String(both.message), /either character, or engine and voice/);
    // The locked voice decides the engine: Asha's is ElevenLabs, which is paid, so it asks first.
    const paid = await mcp.call('voice_speak', { text: 'Hello', character: 'Asha' });
    assert.equal(paid.ok, false);
    assert.match(String(paid.message), /confirm: true/);
    assert.match(String(paid.message), /elevenlabs/);
  } finally {
    mcp.dispose();
  }
});

// ---- the offline speaker tools (research B4 and D8) ----------------------------------------------------------------------------

const speakerRunner = (over: Record<string, unknown> = {}) => ({
  status: async () => ({ available: true, installed: true }),
  check: async () => { throw new Error('unused'); },
  diarize: async () => { throw new Error('unused'); },
  ...over,
}) as any;

test('voice_check_drift compares clips with their voice, and says how to install the tools when they are not there', async () => {
  const items = ['c1', 'c2', 'c3'].map((id) => ({ id, type: 'audio', name: `${id}.wav`, url: 'data:audio', source: 'generated' })) as any[];
  const { ctx } = createTestContext({ mediaItems: [...items, { id: 'pic', type: 'image', name: 'pic', url: 'x', source: 'upload' } as any] });
  const mcp = await createMcpHarness(ctx);
  const { setSpeakerRunner } = await import('./voiceScriptFlowTools.ts');
  const seen: any[] = [];
  setSpeakerRunner(speakerRunner({
    check: async (clips: any[], options: any) => {
      seen.push({ clips: clips.map((clip) => [clip.id, clip.group]), options });
      return {
        summary: '2 clips compared, 1 sounds like a different voice.', groups: [{ group: 'Ravi', referenceId: 'c1', clips: 3 }],
        rows: [{ id: 'c1', name: 'c1.wav', group: 'Ravi', seconds: 4, similarity: null, verdict: 'reference', isReference: true }, { id: 'c2', name: 'c2.wav', group: 'Ravi', seconds: 4, similarity: 0.95, verdict: 'same', isReference: false }, { id: 'c3', name: 'c3.wav', group: 'Ravi', seconds: 3.2, similarity: 0.61, verdict: 'different', isReference: false, note: 'Only 3.2 s of speech: the score is less sure.' }],
      };
    },
  }));
  try {
    const result = await mcp.call('voice_check_drift', { mediaIds: ['c1', 'c2', 'c3'], groups: { c1: 'Ravi', c2: 'Ravi', c3: 'Ravi', zz: 'ignored' }, referenceMediaId: ' c1 ' });
    assert.equal(result.summary, '2 clips compared, 1 sounds like a different voice.');
    assert.deepEqual(seen[0], { clips: [['c1', 'Ravi'], ['c2', 'Ravi'], ['c3', 'Ravi']], options: { referenceId: 'c1' } });
    const rows = result.rows as Array<{ mediaId: string; similarity: number | null; verdict: string; note?: string }>;
    assert.deepEqual(rows.map((row) => [row.mediaId, row.similarity, row.verdict]), [['c1', null, 'reference'], ['c2', 0.95, 'same'], ['c3', 0.61, 'different']]);
    assert.match(rows[2].note || '', /less sure/);
    assert.match(String(result.note), /not a judgement/);

    const bad = async (args: Record<string, unknown>, pattern: RegExp) => { const answer = await mcp.call('voice_check_drift', args); assert.equal(answer.ok, false); assert.match(String(answer.message), pattern); };
    await bad({ mediaIds: ['c1'] }, /at least two/);
    await bad({ mediaIds: ['c1', 'nope'] }, /No media item "nope"/);
    await bad({ mediaIds: ['c1', 'pic'] }, /not an audio or video clip/);
    await bad({ mediaIds: Array.from({ length: 41 }, (_v, i) => `c${i}`) }, /At most 40/);
    setSpeakerRunner(speakerRunner({ status: async () => ({ available: true, installed: false }) }));
    await bad({ mediaIds: ['c1', 'c2'] }, /Speaker tools \(offline\).*an agent cannot install them/);
    setSpeakerRunner(speakerRunner({ status: async () => ({ available: false, installed: false }) }));
    await bad({ mediaIds: ['c1', 'c2'] }, /desktop app/);
  } finally {
    setSpeakerRunner(null);
    mcp.dispose();
  }
});

test('voice_diarize returns who speaks when, with the number of speakers passed on', async () => {
  const { ctx } = createTestContext({ mediaItems: [{ id: 'orig', type: 'video', name: 'scene.mp4', url: 'data:video', source: 'upload', duration: 30 } as any] });
  const mcp = await createMcpHarness(ctx);
  const { setSpeakerRunner } = await import('./voiceScriptFlowTools.ts');
  const asked: any[] = [];
  setSpeakerRunner(speakerRunner({
    diarize: async (item: any, options: any) => {
      asked.push([item.id, options]);
      return { turns: [{ start: 0.5, end: 4.123, speaker: 0 }, { start: 4.6, end: 9, speaker: 1 }, { start: 9.2, end: 12, speaker: 0 }], speakers: 2, seconds: 30, workMs: 6400 };
    },
  }));
  try {
    const result = await mcp.call('voice_diarize', { mediaId: 'orig', speakers: 2, threshold: 0.4, from: 1, to: 20 });
    assert.deepEqual(asked[0], ['orig', { speakers: 2, threshold: 0.4, from: 1, to: 20 }]);
    assert.equal(result.speakers, 2);
    assert.equal(result.workSeconds, 6.4);
    assert.equal(result.summary, '2 speakers: Speaker 1 6 s in 2 turns, Speaker 2 4 s in 1 turn.');
    assert.deepEqual((result.turns as any[])[0], { start: 0.5, end: 4.12, speaker: 'Speaker 1', speakerId: 'speaker_0' });
    assert.match(String(result.note), /Check the result by ear/);
    await mcp.call('voice_diarize', { mediaId: 'orig' });
    assert.deepEqual(asked[1], ['orig', {}], 'nothing is passed that was not asked');
    const missing = await mcp.call('voice_diarize', { mediaId: 'nope' });
    assert.equal(missing.ok, false);
    setSpeakerRunner(speakerRunner({ status: async () => ({ available: true, installed: false }) }));
    const notInstalled = await mcp.call('voice_diarize', { mediaId: 'orig' });
    assert.match(String(notInstalled.message), /press Install/);
  } finally {
    setSpeakerRunner(null);
    mcp.dispose();
  }
});

test('voice_dub_lines with speakers local puts the turns found on this computer on the transcript, before anything is sent when the tools are missing', async () => {
  const media = { id: 'orig', type: 'audio', name: 'talk.wav', url: 'data:audio', source: 'upload', duration: 20 } as any;
  const { ctx } = createTestContext({ mediaItems: [media] });
  const mcp = await createMcpHarness(ctx);
  const { setDubTranscriber, setSpeakerRunner } = await import('./voiceScriptFlowTools.ts');
  let transcribed = 0;
  const bare = (text: string, start: number, end: number) => ({ text, start, end });
  setDubTranscriber(async () => { transcribed += 1; return { provider: 'gemini', languageCode: 'eng', words: [bare('Hello', 1, 1.4), bare('there.', 1.5, 2), bare('Hi', 6, 6.3), bare('back.', 6.4, 7)] }; });
  const asked: any[] = [];
  setSpeakerRunner(speakerRunner({ diarize: async (_item: any, options: any) => { asked.push(options); return { turns: [{ start: 0.8, end: 2.2, speaker: 0 }, { start: 5.8, end: 7.2, speaker: 1 }], speakers: 2, seconds: 20, workMs: 500 }; } }));
  try {
    const plain = await mcp.call('voice_dub_lines', { mediaId: 'orig', confirm: true });
    assert.equal(plain.speakersFrom, 'none');
    assert.deepEqual((plain.lines as any[]).map((line) => line.speakerId), [null, null], 'the provider gave no speakers');
    assert.equal(asked.length, 0, 'the default never runs the local tools');

    const local = await mcp.call('voice_dub_lines', { mediaId: 'orig', confirm: true, speakers: 'local', speakerCount: 2 });
    assert.equal(local.speakersFrom, 'local');
    assert.deepEqual(asked[0], { speakers: 2 });
    assert.deepEqual((local.lines as any[]).map((line) => [line.speakerId, line.text]), [['speaker_0', 'Hello there.'], ['speaker_1', 'Hi back.']]);
    assert.match(String(local.speakersNote), /by ear/);

    // Auto: the transcription's own speakers win when it gave any.
    setDubTranscriber(async () => ({ provider: 'elevenlabs', languageCode: 'eng', words: [{ ...bare('Hello', 1, 1.4), speakerId: 'a' }, { ...bare('there.', 1.5, 2), speakerId: 'a' }] }));
    const given = await mcp.call('voice_dub_lines', { mediaId: 'orig', confirm: true, speakers: 'auto' });
    assert.equal(given.speakersFrom, 'provider');
    assert.equal(asked.length, 1);

    // Local without the tools: refused before the transcription is paid for. Auto falls back and says so.
    setSpeakerRunner(speakerRunner({ status: async () => ({ available: true, installed: false }) }));
    const before = transcribed;
    const refused = await mcp.call('voice_dub_lines', { mediaId: 'orig', confirm: true, speakers: 'local' });
    assert.equal(refused.ok, false);
    assert.match(String(refused.message), /press Install/);
    assert.equal(transcribed, before, 'nothing was transcribed');
    const fallback = await mcp.call('voice_dub_lines', { mediaId: 'orig', confirm: true, speakers: 'auto' });
    assert.equal(fallback.speakersFrom, 'provider');
    setDubTranscriber(async () => ({ provider: 'gemini', languageCode: 'eng', words: [bare('Hello', 1, 1.4)] }));
    const noTools = await mcp.call('voice_dub_lines', { mediaId: 'orig', confirm: true, speakers: 'auto' });
    assert.equal(noTools.speakersFrom, 'none');
    assert.match(String(noTools.speakersNote), /not installed/);
  } finally {
    setDubTranscriber(null);
    setSpeakerRunner(null);
    mcp.dispose();
  }
});

test('voice_check_drift takes a reference clip that is not among the clips to check, and voice_diarize hints when it found only one speaker', async () => {
  const items = ['ref', 'x1'].map((id) => ({ id, type: 'audio', name: `${id}.wav`, url: 'data:audio', source: 'generated' })) as any[];
  const { ctx } = createTestContext({ mediaItems: [...items, { id: 'long', type: 'audio', name: 'long.wav', url: 'data:audio', source: 'upload', duration: 60 } as any] });
  const mcp = await createMcpHarness(ctx);
  const { setSpeakerRunner } = await import('./voiceScriptFlowTools.ts');
  const seen: any[] = [];
  setSpeakerRunner(speakerRunner({
    check: async (clips: any[], options: any) => {
      seen.push({ ids: clips.map((clip) => clip.id), options });
      return { summary: 'ok', groups: [], rows: clips.map((clip) => ({ id: clip.id, name: clip.name, group: '', seconds: 4, similarity: clip.id === 'ref' ? null : 0.93, verdict: clip.id === 'ref' ? 'reference' : 'same', isReference: clip.id === 'ref' })) };
    },
    diarize: async () => ({ turns: [{ start: 0, end: 50, speaker: 0 }], speakers: 1, seconds: 60, workMs: 9000 }),
  }));
  try {
    const result = await mcp.call('voice_check_drift', { mediaIds: ['x1'], referenceMediaId: 'ref' });
    assert.deepEqual(seen[0], { ids: ['x1', 'ref'], options: { referenceId: 'ref' } });
    assert.deepEqual((result.rows as any[]).map((row) => row.mediaId), ['x1'], 'the reference is compared with, not reported');
    const alone = await mcp.call('voice_check_drift', { mediaIds: ['x1'] });
    assert.equal(alone.ok, false);
    assert.match(String(alone.message), /one clip and a referenceMediaId/);

    const one = await mcp.call('voice_diarize', { mediaId: 'long' });
    assert.match(String(one.hint), /Only one speaker was found/);
    const told = await mcp.call('voice_diarize', { mediaId: 'long', speakers: 1 });
    assert.equal(told.hint, undefined, 'no hint when the count was given');
  } finally {
    setSpeakerRunner(null);
    mcp.dispose();
  }
});

test('with the offline transcription chosen, the tools that transcribe ask for no confirm', async () => {
  const restore = withMemoryStorage();
  const media = { id: 'orig', type: 'audio', name: 'talk.wav', url: 'data:audio', source: 'upload', duration: 20 } as any;
  const { ctx } = createTestContext({ mediaItems: [media] });
  const mcp = await createMcpHarness(ctx);
  const { setDubTranscriber } = await import('./voiceScriptFlowTools.ts');
  let transcribed = 0;
  setDubTranscriber(async () => { transcribed += 1; return { provider: 'local-whisper', languageCode: 'en', words: [{ text: 'Hello', start: 1, end: 1.4 }, { text: 'there.', start: 1.5, end: 2 }] }; });
  try {
    const gated = await mcp.call('voice_dub_lines', { mediaId: 'orig' });
    assert.equal(gated.ok, false);
    assert.match(String(gated.message), /confirm: true/, 'a paid provider still asks');
    assert.equal(transcribed, 0);
    (globalThis as unknown as { window: { localStorage: Storage } }).window.localStorage.setItem('transcription_provider_v1', 'local-whisper');
    const free = await mcp.call('voice_dub_lines', { mediaId: 'orig' });
    assert.equal(free.provider, 'local-whisper');
    assert.equal((free.lines as unknown[]).length, 1);
    assert.equal(transcribed, 1);
  } finally {
    setDubTranscriber(null);
    mcp.dispose();
    restore();
  }
});

test('script_import_file lists the chapters of a long book, returns the ones asked for, and a short file whole', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  const { setScriptFileReader } = await import('./voiceScriptFlowTools.ts');
  const words = (n: number) => Array.from({ length: n }, () => 'word').join(' ');
  const chapter = (title: string, n: number) => ({ title, text: `${title}\n\n${words(n)}`, words: n });
  const book = { name: 'book.epub', kind: 'epub', title: 'The Harbour', author: 'A. Writer', chapters: [chapter('One', 5000), chapter('Two', 4000), chapter('Three', 30)], words: 9030, notes: [] } as any;
  const asked: string[] = [];
  setScriptFileReader(async (path) => { asked.push(path); return path.endsWith('short.txt') ? { name: 'short.txt', kind: 'text', chapters: [chapter('Text', 20)], words: 20, notes: [] } as any : book; });
  try {
    const listing = await mcp.call('script_import_file', { path: 'D:\\books\\book.epub' });
    assert.deepEqual(asked, ['D:\\books\\book.epub']);
    assert.equal(listing.words, 9030);
    assert.deepEqual((listing.chapters as any[]).map((c) => [c.n, c.title, c.words]), [[1, 'One', 5000], [2, 'Two', 4000], [3, 'Three', 30]]);
    assert.equal(listing.text, undefined, 'a long book comes back as a list');
    assert.match(String(listing.message), /Call again with chapters/);
    assert.equal(listing.title, 'The Harbour');

    const some = await mcp.call('script_import_file', { path: 'D:\\books\\book.epub', chapters: [3, 1, 99, 'x'] });
    assert.equal(some.truncated, false);
    assert.ok(String(some.text).startsWith('One\n\nword'), 'the chapters come in the book\'s order');
    assert.ok(String(some.text).includes('\n\n\nThree\n\nword'));
    assert.ok(!String(some.text).includes('Two\n\n'));

    const cut = await mcp.call('script_import_file', { path: 'D:\\books\\book.epub', chapters: [1], maxChars: 1000 });
    assert.equal(cut.truncated, true);
    assert.ok((cut.textChars as number) <= 1000);
    assert.ok((cut.cutChars as number) > 20000);

    const whole = await mcp.call('script_import_file', { path: 'D:\\notes\\short.txt' });
    assert.equal(whole.textWords, 21, 'the title and 20 words');
    assert.match(String(whole.text), /^Text\n\nword/);

    const badChapters = await mcp.call('script_import_file', { path: 'D:\\books\\book.epub', chapters: [7, 8] });
    assert.equal(badChapters.ok, false);
    assert.match(String(badChapters.message), /numbers from 1 to 3/);

    setScriptFileReader(async () => { throw new Error('There is no file at that path.'); });
    const missing = await mcp.call('script_import_file', { path: 'D:\\nowhere.docx' });
    assert.equal(missing.ok, false);
    assert.match(String(missing.message), /no file at that path/);
    assert.equal((await mcp.call('script_import_file', {})).ok, false);
  } finally {
    setScriptFileReader(null);
    mcp.dispose();
  }
});

// ---- a character's reference voice (research B4: a locked reference, and a stop when a line drifts) ----------------------------------------------

const referenceFixture = async (): Promise<{ cast: any[]; reference: any }> => {
  const { makeReference } = await import('../../services/voiceReference.ts');
  const made = makeReference({ embedding: Array.from({ length: 512 }, (_, i) => Math.sin(i * 0.3) + 0.2), seconds: 9, label: 'Ravi, the actor' }, '2026-11-27T10:00:00.000Z');
  if (!made.ok) throw new Error(made.message);
  const cast = castFixture();
  cast[0] = { ...cast[0], voiceProfile: { ...cast[0].voiceProfile, reference: made.reference } };
  return { cast, reference: made.reference };
};

test('voice_speak offers ignoreReference, and the tools for the reference voice are listed', async () => {
  const { ctx } = createTestContext();
  const mcp = await createMcpHarness(ctx);
  try {
    const tools = mcp.list();
    const speak = tools.find((tool) => tool.name === 'voice_speak');
    assert.equal(((speak?.inputSchema as any).properties || {}).ignoreReference?.type, 'boolean');
    assert.match(String(speak?.description), /character/);
    const set = tools.find((tool) => tool.name === 'voice_character_reference_set');
    assert.ok(set, 'the tool that keeps a reference voice exists');
    assert.match(String(set?.description), /needsYou/);
    assert.match(String(set?.description), /never the clip/);
  } finally {
    mcp.dispose();
  }
});

test('voice_character_reference_set keeps the fingerprint of a clip with the locked voice, and takes it away again', async () => {
  const items = [{ id: 'take', type: 'audio', name: 'ravi_take3.wav', url: 'data:audio', source: 'generated' }, { id: 'pic', type: 'image', name: 'pic', url: 'x', source: 'upload' }] as any[];
  const { ctx } = createTestContext({ mediaItems: items, extras: { references: castFixture() } as never });
  const mcp = await createMcpHarness(ctx);
  const { setSpeakerRunner } = await import('./voiceScriptFlowTools.ts');
  const { makeReference } = await import('../../services/voiceReference.ts');
  const asked: any[] = [];
  setSpeakerRunner(speakerRunner({
    fingerprint: async (item: any, label: string) => { asked.push([item.id, label]); return makeReference({ embedding: Array.from({ length: 512 }, (_, i) => Math.cos(i * 0.2) + 0.1), seconds: 7.5, label }, '2026-11-27T10:00:00.000Z'); },
  }));
  try {
    const bad = async (args: Record<string, unknown>, pattern: RegExp) => { const answer = await mcp.call('voice_character_reference_set', args); assert.equal(answer.ok, false); assert.match(String(answer.message), pattern); };
    await bad({ character: 'Nobody', mediaId: 'take' }, /There is no single character "Nobody"/);
    await bad({ character: 'Asha', mediaId: 'nope' }, /No media item "nope"/);
    await bad({ character: 'Asha', mediaId: 'pic' }, /not an audio or video clip/);
    await bad({ character: 'Meera Rao', mediaId: 'take' }, /has no locked voice yet.*the reference belongs to the locked voice/);
    const kept = await mcp.call('voice_character_reference_set', { character: 'Ravi', mediaId: 'take' });
    assert.equal(kept.hasReference, true);
    assert.match(String(kept.reference), /ravi_take3\.wav, 7\.5 s of speech, kept 2026-11-27/);
    assert.deepEqual(asked[0], ['take', 'ravi_take3.wav'], 'the label defaults to the clip name');
    const listed = await mcp.call('voice_characters_list', {});
    const ravi = (listed.voices as any[]).find((entry) => entry.name === 'Ravi Sharma');
    assert.match(String(ravi.reference), /ravi_take3\.wav/);
    assert.equal(JSON.stringify(listed).includes('embedding'), false, 'agents see that a reference exists, never the numbers');
    const again = await mcp.call('voice_character_reference_set', { character: 'Ravi', mediaId: 'take', label: 'the actor, take 3' });
    assert.match(String(again.note), /earlier reference was replaced/);
    // locking another voice keeps the reference
    const relocked = await mcp.call('voice_character_voice_set', { character: 'Ravi', engine: 'edge', voice: 'hi-IN-SwaraNeural' });
    assert.equal(relocked.locked, true);
    assert.match(String(((await mcp.call('voice_characters_list', {})).voices as any[]).find((entry) => entry.name === 'Ravi Sharma').reference), /the actor, take 3/);
    const cleared = await mcp.call('voice_character_reference_set', { character: 'Ravi', clear: true });
    assert.equal(cleared.hasReference, false);
    assert.equal(((await mcp.call('voice_characters_list', {})).voices as any[]).find((entry) => entry.name === 'Ravi Sharma').reference, undefined);
    assert.match(String((await mcp.call('voice_character_reference_set', { character: 'Ravi', clear: true })).note), /had no reference voice/);
    // a failed fingerprint says why
    setSpeakerRunner(speakerRunner({ fingerprint: async () => ({ ok: false, message: 'The clip has 1.2 s of speech; a reference needs at least 3 s' }) }));
    await bad({ character: 'Ravi', mediaId: 'take' }, /needs at least 3 s/);
    setSpeakerRunner(speakerRunner({ status: async () => ({ available: true, installed: false }) }));
    await bad({ character: 'Ravi', mediaId: 'take' }, /Speaker tools \(offline\).*an agent cannot install them/);
  } finally {
    setSpeakerRunner(null);
    mcp.dispose();
  }
});

test('voice_check_drift compares with the reference voice of a character: asked for, or named by a group; one clip is then enough', async () => {
  const { cast, reference } = await referenceFixture();
  const items = ['c1', 'c2'].map((id) => ({ id, type: 'audio', name: id + '.wav', url: 'data:audio', source: 'generated' })) as any[];
  const { ctx } = createTestContext({ mediaItems: items, extras: { references: cast } as never });
  const mcp = await createMcpHarness(ctx);
  const { setSpeakerRunner } = await import('./voiceScriptFlowTools.ts');
  const seen: any[] = [];
  setSpeakerRunner(speakerRunner({
    check: async (clips: any[], options: any) => {
      seen.push({ groups: clips.map((clip) => clip.group), references: options.references });
      return { summary: 'ok', groups: [], rows: clips.map((clip) => ({ id: clip.id, name: clip.name, group: clip.group, seconds: 5, similarity: 0.95, verdict: 'same', isReference: false })) };
    },
  }));
  try {
    // a group named like the character: that character's reference is used, and one clip is enough
    const byGroup = await mcp.call('voice_check_drift', { mediaIds: ['c1'], groups: { c1: 'Ravi' } });
    assert.equal(byGroup.summary, 'ok');
    assert.deepEqual(Object.keys(seen[0].references), ['Ravi']);
    assert.equal(seen[0].references.Ravi.name, 'Ravi Sharma');
    assert.deepEqual(seen[0].references.Ravi.embedding, reference.embedding);
    // asked for by name: every clip is compared with it, even with no group
    const asked = await mcp.call('voice_check_drift', { mediaIds: ['c1', 'c2'], character: 'Ravi' });
    assert.equal(asked.summary, 'ok');
    assert.deepEqual(Object.keys(seen[1].references), ['']);
    // without any reference, two clips are still needed, and a character without a reference is refused
    const lone = await mcp.call('voice_check_drift', { mediaIds: ['c1'] });
    assert.equal(lone.ok, false);
    assert.match(String(lone.message), /at least two/);
    const noReference = await mcp.call('voice_check_drift', { mediaIds: ['c1', 'c2'], character: 'Asha' });
    assert.match(String(noReference.message), /Asha has no reference voice yet/);
    const unknown = await mcp.call('voice_check_drift', { mediaIds: ['c1', 'c2'], character: 'Nobody' });
    assert.match(String(unknown.message), /There is no character "Nobody"/);
    // the old shape of the call is unchanged: no references are passed
    await mcp.call('voice_check_drift', { mediaIds: ['c1', 'c2'], groups: { c1: 'Someone', c2: 'Someone' } });
    assert.equal(seen[2].references, undefined);
  } finally {
    setSpeakerRunner(null);
    mcp.dispose();
  }
});
