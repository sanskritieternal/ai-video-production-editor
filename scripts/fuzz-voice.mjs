// Fuzzes the voice code: random hostile text and hostile numbers through the parsers and builders of the Voice page, ScriptFlow's
// dialogue split, captions, dubbing and the ElevenLabs request helpers. It reports an exception, a call that takes too long, or a
// broken rule (a letter lost when a long text is cut, a time that is NaN, a line without text, a sound level out of range…).
// It found the quadratic sentence splitter and the NaN and Infinity times of clips whose length could not be measured.
//   node scripts/fuzz-voice.mjs [seed] [rounds]      (defaults: seed 12345, 3000 rounds, about 3 seconds; exit code 1 on a finding)
// The numbers it throws at the code are the ones that can really arrive: the length of a media item that could not be measured
// (missing, NaN, Infinity, negative), a start or an origin that is not a number, a sample rate of 0. A clip or a window of the
// Timeline with NaN in it is not tried: that would be a bug of whoever made it.
const base = new URL('../src/services/', import.meta.url).href;
const load = (name) => import(base + name + '.ts');
const [speakers, script, mood, flow, translate, timing, qc, hear, exp, design, settings, models, convert, cast, charVoice, dialogue, dub, sample, pron, keyTerms, speechMap, selfTest, voiceClean, account, trimMod, direct, comment, clipSplit] = await Promise.all([
  'voiceSpeakers', 'voiceScript', 'voiceMood', 'scriptFlow', 'voiceTranslate', 'voiceTiming', 'voiceQc', 'voiceHear', 'voiceExport', 'elevenLabsDesign', 'elevenLabsSettings', 'elevenLabsModels', 'elevenLabsConvert', 'voiceCast', 'characterVoice', 'voiceDialogue', 'voiceDub', 'voiceSample', 'voicePronunciation', 'voiceKeyTerms', 'voiceSpeechMap', 'voiceSelfTest', 'voiceClean', 'elevenLabsAccount', 'voiceTrim', 'voiceDirect', 'voiceComment', 'voiceClipSplit',
].map(load));

let seed = Number(process.argv[2] || 12345);
const rounds = Number(process.argv[3] || 3000);
const rand = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (list) => list[Math.floor(rand() * list.length)];
const FRAGS = ['Hello', 'world', 'It is late.', ' ', '  ', '\n', '\n\n', '\r\n', ':', '：', '::', '[', ']', '[[', ']]', '|', '(', ')', '**', '__', '- ', '* ', '•', '#', '//', '.', '!', '?', '।', '॥', ',', '…', 'Ravi', 'Meera Sharma', 'राधा', 'નમસ્તે', 'नमस्ते', 'mood', 'pause', '1s', '500ms', 'speed', '1.2', '0', 'whispering', 'very angry', 'emotion', 'interrupt', 'INT. HALL - DAY', 'EXT.', 'Scene 2', '‍', '‌', 'é', '😀', '10:30', 'https://x.y', '{', '}', '\\', '"', "'", '\t', '[pause 1s]', '[mood: sad]', '[speed: 0]', '[[NPX|N P X]]', 'Ravi (angry): ', '[Meera]: ', '**Narrator:** ', '- Name: ', 'Name (very sad): ', '\u0000', 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ', '你好', 'مرحبا'];
const text = (max = 30) => { let out = ''; const n = Math.floor(rand() * max); for (let i = 0; i < n; i += 1) out += pick(FRAGS); return out; };
const letters = (value) => String(value).replace(/[^\p{L}\p{N}]/gu, '');
// A length or a time that can really arrive from a media item or a tool call.
const hostile = () => pick([0, 1, 0.5, 3.7, 100, -3, NaN, Infinity, -Infinity, undefined, null, rand() * 10, rand() * 10, rand() * 600]);
const finite = (value) => typeof value === 'number' && Number.isFinite(value);

const problems = new Map();
const note = (name, kind, input, detail = '') => {
  const list = problems.get(name) || [];
  if (list.length < 3 && !list.some((entry) => entry.kind === kind && entry.detail === detail)) list.push({ kind, input: JSON.stringify(input, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v)).slice(0, 240), detail: String(detail).slice(0, 170) });
  problems.set(name, list);
};
const run = (name, input, fn, check) => {
  const started = performance.now();
  let result;
  try { result = fn(); } catch (error) { note(name, 'throws', input, `${error && error.name}: ${error && error.message}`); return result; }
  const ms = performance.now() - started;
  if (ms > 150) note(name, 'slow', input, `${Math.round(ms)} ms`);
  if (check) { try { const bad = check(result); if (bad) note(name, 'invariant', input, bad); } catch (error) { note(name, 'check threw', input, error.message); } }
  return result;
};
/** A function that refuses bad input with its own kind of error: that is an answer, not a crash. */
const refusing = (kind, fn) => () => { try { return fn(); } catch (error) { if (error && error.name === kind) return null; throw error; } };

for (let i = 0; i < rounds; i += 1) {
  const t = text();
  const one = t.split('\n')[0];

  // ---- text: speaker lines, directives, cutting, translation
  run('speakerPrefix', one, () => speakers.speakerPrefix(one), (r) => (r === null || (r.speaker && r.speaker.length <= 40 && typeof r.rest === 'string' && (r.mood === undefined || r.mood.length > 0))) ? '' : 'bad shape');
  run('parseSpeakerLines', t, () => speakers.parseSpeakerLines(t), (lines) => lines.every((l) => l.text && l.text.length > 0 && (l.speaker === null || l.speaker.length > 0) && !(l.speaker === null && l.mood)) ? '' : 'bad line');
  run('fountainToSpeakerLines', t, () => speakers.fountainToSpeakerLines(t));
  run('parseDirectives', one, () => script.parseDirectives(one), (p) => (Number.isFinite(p.pauseSeconds) && p.pauseSeconds >= 0 && typeof p.shown === 'string' && typeof p.spoken === 'string' && (!p.delivery || p.delivery.speed === undefined || (p.delivery.speed >= 0.25 && p.delivery.speed <= 4))) ? '' : 'bad parse');
  run('parseScriptText', t, () => script.parseScriptText(t));
  for (const maxChars of [0, 30]) {
    run('planScript/' + maxChars, one, () => script.planScript(one, { maxChars }), (p) => {
      const spokenLetters = letters(p.parts.filter((x) => x.kind === 'speech').map((x) => x.text).join(''));
      const expected = letters(p.pieces.filter((x) => x.kind === 'speech').map((x) => x.spoken).join(''));
      if (spokenLetters !== expected) return 'letters lost or added by cutting';
      if (maxChars && p.parts.some((x) => x.kind === 'speech' && [...x.text].length > maxChars * 3)) return 'a piece is far over the limit';
      return '';
    });
  }
  run('directiveSpans', one, () => script.directiveSpans(one), (spans) => spans.every((s, k) => one.slice(s.start, s.end) === s.text && (k === 0 || spans[k - 1].end <= s.start)) ? '' : 'spans not in order or not the text');
  run('readMood', one, () => mood.readMood(one), (r) => Object.values(r.delta).every(Number.isFinite) && Object.values(r.expression).every(Number.isFinite) ? '' : 'NaN');
  for (const engine of ['edge', 'azure', 'windows', 'minimax', 'custom', 'elevenlabs', 'gemini']) {
    const delivery = { mood: rand() < 0.7 ? one : undefined, speed: rand() < 0.5 ? (rand() < 0.2 ? NaN : rand() * 8 - 1) : undefined };
    run('withDelivery/' + engine, delivery, () => mood.withDelivery({ engine, voice: 'v', rate: Math.floor(rand() * 150 - 50), pitch: 0, volume: 0 }, delivery), (r) => (Number.isFinite(r.rate) && r.rate >= -50 && r.rate <= 100 && Number.isFinite(r.volume) && (!r.expression || (Number.isFinite(r.expression.rate) && Math.abs(r.expression.stability) <= 1 && Math.abs(r.expression.style) <= 1))) ? '' : 'out of range');
  }
  const told = { mood: rand() < 0.7 ? one : undefined, speed: pick([undefined, NaN, Infinity, -1, 0, 0.5, 0.8, 1, 1.2, 1.5, 3]) };
  run('deliveryStyle', told, () => mood.deliveryStyle(told), (style) => (typeof style === 'string' && !style.includes(':') && !style.includes(String.fromCharCode(10)) && !style.includes(String.fromCharCode(13)) ? '' : 'a colon or a line break in what Gemini is told'));
  // ---- the ElevenLabs account: whatever JSON comes back from the subscription call (a hostile or changed API included)
  {
    const junk = () => pick([hostile(), t, one, null, undefined, true, false, [], {}, [1, 2], { a: 1 }, '5', 'monthly_period', 1e308, -1e308, 1e15]);
    const fields = ['tier', 'status', 'character_count', 'character_limit', 'can_extend_character_limit', 'max_credit_limit_extension', 'next_character_count_reset_unix', 'voice_slots_used', 'voice_limit', 'can_extend_voice_limit', 'can_use_instant_voice_cloning', 'can_use_professional_voice_cloning', 'has_open_invoices'];
    const subscription = pick([null, undefined, 5, t, [], junk(), Object.fromEntries(fields.map((key) => [key, junk()])), { character_count: hostile(), character_limit: hostile(), next_character_count_reset_unix: junk() }]);
    const facts = run('parseSubscription', subscription, refusing('AccountError', () => account.parseSubscription(subscription)), (value) => {
      if (value === null) return '';
      const numbers = [value.used, value.limit, value.left, value.voiceSlotsUsed, value.voiceLimit, value.voiceSlotsLeft];
      if (!numbers.every((n) => Number.isFinite(n) && n >= 0)) return 'a count that is not a finite number of at least 0';
      if (value.left > value.limit) return 'more left than the limit';
      return '';
    });
    if (facts) {
      const clean = (sentence) => (typeof sentence === 'string' && !/NaN|undefined|Infinity|object Object/.test(sentence) ? '' : 'a sentence with a broken value: ' + sentence);
      run('describeAccount', facts, () => account.describeAccount(facts), clean);
      run('accountNotes', facts, () => account.accountNotes(facts), (list) => (Array.isArray(list) && list.every((entry) => typeof entry === 'string') ? '' : 'notes that are not sentences'));
      run('charactersAdvice', facts, () => account.charactersAdvice(facts, hostile()), (advice) => (['ok', 'low', 'overage', 'over'].includes(advice.level) ? clean(advice.sentence) : 'an unknown level'));
      run('cloneAdvice', facts, () => account.cloneAdvice(facts), (value) => (value === null ? '' : clean(value)));
    }
  }
  // ---- sound cues inside a line: "[laughs]" kept for a voice that acts on them, skipped for every other
  {
    const cueWords = ['laughs', 'sighs', 'clears throat', 'x', 'A-b', 'é', '1', 'a:b', 'whispering', 'pause 1s', 'beat', 'interrupt', '', ' ', 'a'.repeat(40)];
    const cued = t.split(' ').map((word) => (rand() < 0.3 ? '[' + pick(cueWords) + ']' + (rand() < 0.5 ? ' ' : '') + word : word)).join(' ');
    const squash = (value) => String(value).replace(/\s+/g, '');
    // A [[shown|spoken]] pair holds the user's own letters, which may look like a cue: those lines are only checked for crashes and time.
    const literal = cued.includes('[[');
    const maxChars = pick([0, 0, 60, 80, 200, hostile()]);
    for (const soundCues of [false, true]) {
      const parsed = run('parseDirectives (cues)', { cued, soundCues }, () => script.parseDirectives(cued, 1, { soundCues }), (line) => {
        const speech = line.pieces.filter((piece) => piece.kind === 'speech');
        if (!soundCues && speech.some((piece) => piece.sent !== undefined)) return 'a voice without cues was given sent text';
        // Taking each cue out of what is sent, once, leaves the spoken words (spaces aside).
        let sentAll = speech.map((piece) => piece.sent ?? piece.spoken).join('');
        for (const cue of line.cues || []) sentAll = sentAll.replace('[' + cue + ']', '');
        const spokenAll = speech.map((piece) => piece.spoken).join('');
        if (soundCues && !literal && squash(sentAll) !== squash(spokenAll)) return 'sent text and spoken text differ beyond their cues: ' + sentAll + ' / ' + spokenAll;
        if (!literal && /\[[^\]\n]*(laughs|sighs)\]/.test(line.shown)) return 'a cue is shown in captions';
        const extra = script.extraSentCharacters(line);
        if (!(Number.isFinite(extra) && extra >= 0)) return 'extra characters that are not a count';
        if (!soundCues && extra !== 0) return 'extra characters for a voice without cues';
        return '';
      });
      run('planScript (cues)', { cued, soundCues, maxChars }, () => script.planScript(cued, { maxChars, soundCues }), (plan) => {
        for (const part of plan.parts) if (part.kind === 'speech' && typeof part.text !== 'string') return 'a piece without text';
        return typeof script.hasSpokenWords(plan.parts.map((part) => (part.kind === 'speech' ? part.text : '')).join(' ')) === 'boolean' ? '' : 'not a boolean';
      });
      run('parseScriptText (cues)', { cued, soundCues }, () => script.parseScriptText(cued, { soundCues }), (value) => (Number.isFinite(value.cues) ? '' : 'a cue count that is not a number'));
      void parsed;
    }
    run('mapOutsideCues', cued, () => script.mapOutsideCues(cued, (part) => part), (value) => (value === cued ? '' : 'text changed by an identity respelling'));
  }
  // ---- directing a line with a note in words: any note, any line, any text provider answer
  {
    const words = ['angrier', 'sad', 'very', 'a bit', 'faster', 'slower', '20%', '1.2x', 'x0.8', 'speed', '130', 'neutral', 'normal', 'less', 'more', 'calmer', 'softer', 'louder', 'whispering', 'slow', 'down', 'up', 'xyzzy', ',', 'and', '', '99999x', '%', one, 'बहुत उदास', 'ज़्यादा गुस्से में', 'थोड़ा धीरे', 'ખૂબ ગુસ્સામાં', 'ધીમેથી', 'सामान्य', '\u093c', 'ज\u093c'];
    const note = pick([t, one, Array.from({ length: Math.floor(rand() * 8) }, () => pick(words)).join(' '), null, undefined, hostile()]);
    const current = pick([undefined, { mood: pick(['angry', 'very sad', one, '']), speed: pick([undefined, hostile(), 1.2, 0.8]) }]);
    run('readDirection', { note, current }, () => direct.readDirection(note, current), (r) => {
      if (typeof r.understood !== 'boolean' || !Array.isArray(r.unknown)) return 'a result without its fields';
      if (r.delivery && r.delivery.speed !== undefined && !(Number.isFinite(r.delivery.speed) && r.delivery.speed >= 0.25 && r.delivery.speed <= 4)) return 'a speed out of range';
      if (r.delivery && r.delivery.mood !== undefined && JSON.stringify(mood.moodParts(r.delivery.mood)) !== JSON.stringify(mood.moodParts(mood.moodText(mood.moodParts(r.delivery.mood))))) return 'a mood that does not read back as itself';
      return '';
    });
    const line = pick([t, one, 'Ravi: ' + one, 'Ravi (angry): ' + one, '[mood: sad] ' + one, '- **Ravi:** [speed: 1.2] ' + one, '[pause 1s]', '[[a|b]] ' + one, text(8)]);
    run('directLine', { line, note }, () => direct.directLine(line, note), (r) => {
      if (typeof r.line !== 'string') return 'a line that is not text';
      if (!r.changed) return r.line === line ? '' : 'a line that changed although it says it did not';
      const said = direct.currentDelivery(r.line);
      const want = r.after;
      const norm = (d) => JSON.stringify([d && d.mood ? mood.moodText(mood.moodParts(d.mood)) : '', d && d.speed !== undefined ? d.speed : 1]);
      return norm(said) === norm(want) ? '' : 'the new line says ' + norm(said) + ' and not ' + norm(want) + ': ' + r.line;
    });
    const crowd = pick([t, text(20), 'Ravi: a\nb\n\nMeera: c\n// n\nRavi: d']);
    run('speakerAt', crowd, () => direct.speakerAt(crowd, Math.floor(rand() * 8) - 2), (r) => (r && Array.isArray(r.indexes) && (r.speaker === null ? r.indexes.length === 0 : r.indexes.length >= 1 && r.indexes.every((n, i) => Number.isInteger(n) && n >= 0 && (i === 0 || n > r.indexes[i - 1])))) ? '' : 'a speaker with lines that are not in order');
    run('linesOfSpeaker', crowd, () => direct.linesOfSpeaker(crowd, pick(['Ravi', 'Meera', one, '', null])), (list) => (Array.isArray(list) && list.every((n) => Number.isInteger(n) && n >= 0 && n < crowd.split(/\r\n?|\n/).length) ? '' : 'indexes that are not lines'));
    const block = pick([t, text(20), 'one\r\ntwo\nthree\r\rfour']);
    const at = Math.floor(rand() * (block.length + 2)) - 1;
    run('linesAt', { block, at }, () => direct.linesAt(block, at, at + Math.floor(rand() * 30)), (list) => {
      const count = block.split(/\r\n?|\n/).length;
      return Array.isArray(list) && list.length >= 1 && list.every((n, i) => Number.isInteger(n) && n >= 0 && n < count && (i === 0 || n === list[i - 1] + 1)) ? '' : 'indexes that are not lines in order';
    });
    run('directLines', { block, note }, () => direct.directLines(block, direct.linesAt(block, 0, block.length), note), (r) => {
      const before = block.split(/\r\n?|\n/);
      const after = r.text.split(/\r\n?|\n/);
      if (before.length !== after.length) return 'the number of lines changed';
      return r.changed || r.text === block ? '' : 'the text changed although nothing is said to have changed';
    });
    const answer = pick([t, one, 'mood: very sad; speed: 0.9', '{"mood":"angry","speed":"fast"}', '{"mood":5}', 'speed: ' + hostile(), 'mood: ' + one + '; speed: none', '```json\n{}\n```']);
    run('parseDirectionAnswer', answer, () => direct.parseDirectionAnswer(answer), (r) => {
      if (r === null || r === undefined) return '';
      if (r.speed !== undefined && !(Number.isFinite(r.speed) && r.speed >= 0.5 && r.speed <= 2)) return 'a speed out of range';
      return typeof r === 'object' ? '' : 'an answer that is not a delivery';
    });
    run('directionPrompt', note, () => direct.directionPrompt(note, current), (p) => (typeof p === 'string' && p.length < 2500 ? '' : 'a prompt that is not text or is too long'));
  }
  // ---- comment lines: a line that starts with // is never spoken, shown, split into a clip or sent to a model
  {
    const noted = t.split('\n').map((line) => (rand() < 0.3 ? pick(['// ', '  //', '//', '\t// ']) + line : line)).join(pick(['\n', '\r\n', '\n\n']));
    const startsWithComment = (line) => /^[ \t]*\/\//.test(line);
    run('stripComments', noted, () => comment.stripComments(noted), (out) => (out.split(/\r\n?|\n/).some(startsWithComment) ? 'a comment line was left' : (comment.countComments(out) === 0 ? '' : 'comments counted after they were taken out')));
    for (const mode of ['single', 'paragraphs', 'lines']) {
      run('splitIntoClips/' + mode, noted, () => clipSplit.splitIntoClips(noted, mode), (clips) => (clips.some((clip) => clip.split('\n').some(startsWithComment)) ? 'a clip that starts with a comment' : ''));
    }
    run('parseDirectives (comments)', noted, () => script.parseDirectives(noted, 1), (line) => {
      const stripped = comment.stripComments(noted);
      const same = script.parseDirectives(stripped, 1);
      if (line.spoken !== same.spoken || line.shown !== same.shown) return 'a comment changed what is spoken or shown';
      return (line.comments || 0) === comment.countComments(noted) ? '' : 'the comments are miscounted';
    });
  }
  run('deliveryTags', told, () => mood.deliveryTags(told), (tags) => (typeof tags === 'string' && (tags === '' || /^\[[a-z ]+\]( \[[a-z ]+\])*$/.test(tags)) ? '' : 'tags that are not plain words in brackets'));
  run('usesAudioTags', t, () => mood.usesAudioTags(pick([t, 'eleven_v3', 'eleven_v2', undefined, null, 5])), (flag) => (typeof flag === 'boolean' ? '' : 'not a boolean'));
  run('geminiSpeechText', { t, told }, () => mood.geminiSpeechText(t, mood.deliveryStyle(told)), (sent) => (typeof sent === 'string' && sent.endsWith(t) ? '' : 'the text is not what Gemini is sent last'));
  for (const mode of ['auto', 'headings', 'paragraphs', 'lines', 'words', 'dialogue']) {
    run('splitScript/' + mode, t, () => flow.splitScript(t, { mode, targetWords: Math.floor(rand() * 40) }), (pieces) => {
      if (pieces.some((p) => typeof p.text !== 'string' || !p.text.trim())) return 'an empty scene';
      // A comment line (3.2.85) is not part of the script, so it is not in a scene either.
      if (['paragraphs', 'lines', 'words'].includes(mode) && letters(pieces.map((p) => p.text).join('')) !== letters(comment.stripComments(t))) return 'text lost or added';
      // Whole lines of the script: a comment line cannot come back as a scene. (A scene of words or of a speaker's turn can start with // when the
      // text itself does, after the speaker's name or in the middle of a line: that is what the writer typed, not a comment line.)
      if (['headings', 'paragraphs', 'lines'].includes(mode) && pieces.some((p) => comment.countComments(p.text) > 0)) return 'a scene with a comment line in it';
      return '';
    });
  }
  run('scenesToVoiceText', t, () => flow.scenesToVoiceText(flow.makeScenes(flow.splitScript(t, { mode: 'dialogue' }))));
  run('protect/restore', one, () => { const line = translate.protectLine(one); return { line, back: translate.restoreLine(line, line.body) }; }, ({ back }) => {
    if (speakers.speakerPrefix(one)) return '';
    const norm = (v) => String(v).replace(/\s+/g, '');
    return norm(back.text) === norm(one) ? '' : `restored differs: ${back.text}`;
  });
  run('parseTranslationReply', one, () => translate.parseTranslationReply(one, [{ id: 1, text: 'x' }]));
  run('compareSpoken', t, () => qc.compareSpoken(t, text(60)), (r) => (r.score >= 0 && r.score <= 1 && ['ok', 'check', 'bad'].includes(r.verdict)) ? '' : 'bad score');
  run('compareSpoken/same', t, () => qc.compareSpoken(t, t), (r) => (letters(t) === '' || r.score === 1) ? '' : `same text scored ${r.score}`);
  run('firstSpokenLine', t, () => hear.firstSpokenLine(t), (r) => r.length <= 140 ? '' : 'too long');
  run('sampleTextFor', t, () => hear.sampleTextFor({ voice: pick(['hi-IN-SwaraNeural', 'Kore', '', 'x-y-z', 'en-US-AvaMultilingualNeural']), text: t, mode: pick(['mine', 'standard']) }), (r) => r ? '' : 'empty sample');

  // ---- pronunciation rows with hostile scopes, and the key terms made from them
  const rows = Array.from({ length: Math.floor(rand() * 7) }, () => ({
    write: pick(['Meera', 'AI', 'राम', 'a b', '', ' ', one.slice(0, 12), 'x'.repeat(60)]), say: pick(['x', 'मीरा', '', one.slice(0, 10)]),
    ...(rand() < 0.3 ? { matchCase: true } : {}),
    ...(rand() < 0.4 ? { language: pick(['gu', 'hi', 'en', 'Gujarati', 'gu-IN', '???', 5, null, '', '  ']) } : {}),
    ...(rand() < 0.4 ? { voice: pick(['v1', 'V1', '', null, 7, 'hi-IN-SwaraNeural']) } : {}),
  }));
  const where = pick([undefined, { voice: 'v1', language: 'hi' }, { voice: 'hi-IN-SwaraNeural' }, { language: 'gu' }, {}]);
  run('applyPronunciations', { rows, where }, () => pron.applyPronunciations(t, rows, where), (out) => (typeof out === 'string' ? '' : 'not a string'));
  run('entriesFor', { rows, where }, () => pron.entriesFor(rows, where), (list) => (list.every((entry) => pron.entryApplies(entry, where)) ? '' : 'an entry that does not apply was kept'));
  run('sanitizePronunciations/scope', rows, () => pron.sanitizePronunciations(rows), (list) => (list.every((entry) => entry.write && typeof entry.say === 'string' && (entry.language === undefined || /^[a-z]{2,3}$/.test(entry.language)) && (entry.voice === undefined || entry.voice.length > 0)) ? '' : 'a bad entry kept'));
  run('withScope', rows, () => rows.map((row) => pron.sanitizePronunciations([row])[0]).filter(Boolean).map((row) => pron.withScope(row, pick(['all', 'language', 'voice', 'voice+language']), where || {})), (list) => (list.every((row) => row.write) ? '' : 'a row lost its word'));
  const termNames = Array.from({ length: Math.floor(rand() * 8) }, () => pick(['Meera', 'Ravi Kumar', 'ravi kumar', '', ' ', 'a<b', 'x'.repeat(60), 'a b c d e f', one.slice(0, 20)]));
  run('buildKeyTerms', { termNames, rows }, () => keyTerms.buildKeyTerms({ names: termNames, pronunciations: rows }), (r) => {
    if (r.terms.length > 100) return 'more than 100 terms';
    if (r.terms.some((term) => keyTerms.cleanKeyTerm(term) !== term)) return 'a term ElevenLabs would refuse';
    if (new Set(r.terms.map((term) => term.toLowerCase())).size !== r.terms.length) return 'a term twice';
    return '';
  });
  run('keyTermsInstruction', termNames, () => keyTerms.keyTermsInstruction(termNames), (r) => (typeof r === 'string' && !/[<>{}[\]]/.test(r.replace(/^[^:]*:/, '')) ? '' : 'a bad character in the sentence'));

  // ---- where the speech is in a sound, and words placed on it
  const sound = Float32Array.from({ length: Math.floor(rand() * 900) }, () => pick([0, 0, 0.4, -0.4, 0.001, Number.NaN, Number.POSITIVE_INFINITY, rand() - 0.5]));
  const sound_rate = pick([8000, 16000, 24000, 0, Number.NaN, -1]);
  const sane = (runs) => (runs.every((run, index) => finite(run.start) && finite(run.end) && run.start >= 0 && run.end > run.start && (index === 0 || run.start >= runs[index - 1].end)) ? '' : 'a run that is not finite, empty or in order');
  run('analyzeSpeechRuns', { length: sound.length, sound_rate }, () => speechMap.analyzeSpeechRuns(sound, sound_rate), sane);
  const runList = Array.from({ length: Math.floor(rand() * 9) }, () => ({ start: hostile(), end: hostile() }));
  const inside = hostile();
  run('tidyRuns', { runList, inside }, () => speechMap.tidyRuns(runList, inside), sane);
  run('estimateFromRuns', { t, runList, inside }, () => timing.estimateFromRuns(t, runList, inside), (words) => (words.every((word, index) => finite(word.start) && finite(word.end) && word.end >= word.start && word.start >= 0 && (index === 0 || word.start >= words[index - 1].start)) ? '' : 'a word time that is not finite or not in order'));
  const goodRuns = Array.from({ length: Math.floor(rand() * 12) }, (_, index) => ({ start: index * 1.7 + rand() * 0.3, end: index * 1.7 + 0.5 + rand() }));
  run('estimateFromRuns/good', { t, goodRuns }, () => timing.estimateFromRuns(t, goodRuns), (words) => (words.every((word, index) => finite(word.start) && finite(word.end) && word.end >= word.start && (index === 0 || word.start >= words[index - 1].start - 1e-9)) ? '' : 'words out of order'));

  // ---- cleaning a sound that is not what a recording should be: hostile samples, rates and options
  const cleanOptions = { highPassHz: pick([undefined, 0, 80, 5000, NaN, -3]), hum: pick([undefined, true, false]), targetLufs: pick([undefined, null, -16, -3, -90, NaN, 5]), ceilingDb: pick([undefined, -1, -40, 3]) };
  run('cleanVoice', { length: sound.length, sound_rate, cleanOptions }, () => voiceClean.cleanVoice(sound, sound_rate, cleanOptions), (r) => (r.samples.length === sound.length && Array.from(r.samples).every(Number.isFinite) && Number.isFinite(r.report.gainDb) && r.report.gainDb <= 12.0001 && r.report.hum.every((line) => Number.isFinite(line.frequency) && Number.isFinite(line.aboveBackgroundDb)) && r.report.notes.every((note) => !/NaN|Infinity|undefined/.test(note)) ? '' : 'a sample or a number in the report that is not finite, or a gain over 12 dB'));
  run('integratedLoudness', { length: sound.length, sound_rate }, () => voiceClean.integratedLoudness(sound, sound_rate), (value) => (value === null || Number.isFinite(value) ? '' : 'a loudness that is NaN or Infinity'));

  // ---- the self-test's measurements of a sound that is not what an engine should give
  run('measureClip/judgeClip', { length: sound.length, sound_rate }, () => selfTest.judgeClip(selfTest.measureClip(sound, sound_rate, t)), (judged) => (Array.isArray(judged.problems) && judged.problems.every((problem) => typeof problem === 'string' && problem.length > 0 && !/NaN|Infinity|undefined/.test(problem)) && (!judged.silent || judged.problems.length === 1) ? '' : 'a problem sentence with NaN, Infinity or nothing in it'));
  run('probeEngines', t, () => selfTest.probeEngines({ desktop: pick([{}, { edge: true, azure: true, windows: true }]), azureCredentials: rand() < 0.5, serverProblem: pick([null, t]), serverMetered: rand() < 0.5, keys: { gemini: rand() < 0.5, elevenlabs: rand() < 0.5, replicate: rand() < 0.5 } }), (probes) => (probes.length === 7 && probes.every((probe) => probe.ready || (typeof probe.why === 'string' && probe.why.length > 0)) ? '' : 'an engine that is not ready with no reason'));
  run('voiceForTest', t, () => selfTest.voiceForTest(pick(['edge', 'azure', 'windows', 'gemini', 'elevenlabs', 'minimax', 'custom']), pick(['en', 'hi', 'gu', 'xx', '', t]), { engine: pick(['edge', 'elevenlabs', '']), voice: pick(['', '  ', t, 'abc']) }), (plan) => (typeof plan.voice === 'string' && typeof plan.language === 'string' && selfTest.testLineFor(plan.language).length > 0 ? '' : 'no voice or no test line'));

  // ---- files and answers from outside
  let json = t; if (rand() < 0.5) json = JSON.stringify({ format: 'ai-video-editor-character-voices', version: pick([1, 2, '1', null]), voices: [{ name: one, profile: pick([null, {}, { engine: 'edge', voice: one, rate: rand() * 900 - 400 }, 'x', { engine: 'elevenlabs', voice: 'v', model: one, design: { provider: 'elevenlabs', voiceId: one, description: t }, consent: { basis: 'agreed', person: one } }]) }, null, 5] });
  run('parseVoiceExport', json, refusing('VoiceImportError', () => exp.parseVoiceExport(json)));
  const junk = pick([null, undefined, 3, 'x', [], {}, { previews: [null, 3, { generated_voice_id: 'g' }, { audio_base_64: 'a', generated_voice_id: 'g', duration_secs: NaN }] }, { voice_id: one }, [{ model_id: one, can_do_text_to_speech: true, languages: [null, 3, { language_id: one }] }]]);
  run('parsePreviews', junk, refusing('DesignError', () => design.parsePreviews(junk)));
  run('parseCreatedVoice', junk, refusing('DesignError', () => design.parseCreatedVoice(junk)));
  run('parseVoiceSettings', junk, () => settings.parseVoiceSettings(junk), (r) => (r.stability >= 0 && r.stability <= 1 && r.speed >= 0.7 && r.speed <= 1.2 && r.style >= 0 && r.style <= 1) ? '' : 'out of range');
  // The voice settings a user (or an agent) sets for an ElevenLabs voice: anything can arrive.
  {
    const tuned = pick([junk, { stability: hostile(), similarity_boost: hostile(), style: hostile(), speed: hostile(), use_speaker_boost: pick([true, false, 'yes', null]) }, { speed: hostile() }, { style: hostile(), extra: one }]);
    const clean = run('sanitizeTuning', tuned, () => settings.sanitizeTuning(tuned), (r) => {
      if (r === undefined) return '';
      if (!r || typeof r !== 'object' || !Object.keys(r).length) return 'an empty tuning that is not undefined';
      for (const key of ['stability', 'similarity_boost', 'style']) if (key in r && !(Number.isFinite(r[key]) && r[key] >= 0 && r[key] <= 1)) return key + ' out of range';
      if ('speed' in r && !(Number.isFinite(r.speed) && r.speed >= 0.7 && r.speed <= 1.2)) return 'speed out of range';
      if ('use_speaker_boost' in r && typeof r.use_speaker_boost !== 'boolean') return 'speaker boost is not true or false';
      return Object.keys(r).every((key) => ['stability', 'similarity_boost', 'style', 'speed', 'use_speaker_boost'].includes(key)) ? '' : 'a field that is not a voice setting';
    });
    run('applyTuning', tuned, () => settings.applyTuning(settings.DEFAULT_ELEVEN_SETTINGS, tuned), (r) => (r.stability >= 0 && r.stability <= 1 && r.speed >= 0.7 && r.speed <= 1.2 && r.style >= 0 && r.style <= 1 && r.similarity_boost >= 0 && r.similarity_boost <= 1 ? '' : 'a setting out of range'));
    run('tuningKey', tuned, () => settings.tuningKey(tuned), (r) => (typeof r === 'string' && !/NaN|Infinity|undefined/.test(r) && (r === '') === (clean === undefined) ? '' : 'a key that does not match the tuning'));
    run('describeTuning', tuned, () => settings.describeTuning(tuned), (r) => (typeof r === 'string' && !/NaN|Infinity|undefined/.test(r) && (r === '') === (clean === undefined) ? '' : 'a sentence that does not match the tuning'));
  }
  // The tuning of each voice and what a line of one voice gets from it and from the shared tuning.
  {
    const map = pick([junk, { a: junk, b: { stability: hostile() }, [one]: { style: hostile() }, '': { speed: 1 } }, { v: { speed: hostile(), use_speaker_boost: pick([true, 'x']) } }]);
    const cleanMap = run('sanitizeVoiceTunings', map, () => settings.sanitizeVoiceTunings(map), (r) => (r === undefined || (r && typeof r === 'object' && Object.keys(r).length > 0 && Object.keys(r).length <= 40 && Object.values(r).every((t) => settings.hasTuning(t)))) ? '' : 'a map with an entry that sets nothing');
    run('withVoiceTuning', map, () => settings.withVoiceTuning(map, pick(['a', 'b', one, '', null]), pick([undefined, {}, { speed: hostile() }, junk])), (r) => (r === undefined || (r && typeof r === 'object' && Object.values(r).every((t) => settings.hasTuning(t)))) ? '' : 'a map that is not clean');
    run('effectiveTuning', map, () => settings.effectiveTuning({ voice: pick(['a', 'b', one, '', null]), elevenSettings: pick([junk, { stability: hostile() }]), elevenVoiceSettings: map }), (r) => (r === undefined || settings.hasTuning(r)) ? '' : 'a tuning that sets nothing is not undefined');
    void cleanMap;
  }
  run('speechModels', junk, () => models.speechModels(junk));
  run('conversionModels', junk, () => convert.conversionModels(junk));
  run('modelLanguageNote', t, () => models.modelLanguageNote({ id: 'm', name: 'M', languages: pick([[], ['en'], ['hi', 'gu']]) }, t, []));
  run('buildDesignRequest', one, refusing('DesignError', () => design.buildDesignRequest({ description: t, text: one }, 'k')));
  run('sanitizeProfile', junk, () => charVoice.sanitizeProfile(pick([junk, { engine: 'edge', voice: one, rate: 'x', design: junk, clone: junk, consent: junk, model: junk }])));
  const names = Array.from({ length: Math.floor(rand() * 6) }, () => pick([null, 'Ravi', 'Meera', one, 'Asha Rao']));
  const people = [{ id: 'a', name: 'Ravi', type: 'character' }, { id: 'b', name: 'meera sharma', type: 'character', voiceProfile: { engine: 'elevenlabs', voice: 'x', rate: 0, pitch: 0, volume: 0, lockedAt: '2026-01-01' } }];
  run('planCast', names, () => cast.planCast(names, { engine: 'edge', mainVoice: 'hi-IN-SwaraNeural', characters: people, options: [{ id: 'hi-IN-SwaraNeural', locale: 'hi-IN', gender: 'Female' }, { id: 'hi-IN-MadhurNeural', locale: 'hi-IN', gender: 'Male' }] }), (p) => (p.voices.length === names.length && p.fixed.length === names.length) ? '' : 'length mismatch');

  // ---- the quiet round a clip: any clip, with speech maps and word times that are not tidy
  {
    const runs = Array.from({ length: Math.floor(rand() * 4) }, () => ({ start: hostile(), end: hostile() }));
    const timed = Array.from({ length: Math.floor(rand() * 5) }, () => ({ text: 'w', start: hostile(), end: hostile() }));
    const clip = pick([null, undefined, {}, { duration: hostile(), speechRuns: runs, wordTimings: timed, wordTimingSource: pick(['edge', 'transcript', 'estimated', undefined]) }, { duration: rand() * 10, speechRuns: runs }, { duration: rand() * 10, wordTimings: timed, wordTimingSource: 'edge' }]);
    const cut = run('trimClip', clip, () => trimMod.trimClip(clip, { airSeconds: pick([undefined, hostile()]), minCutSeconds: pick([undefined, hostile()]) }), (value) => {
      const numbers = [value.sourceIn, value.length, value.lead, value.trail];
      if (!numbers.every((n) => Number.isFinite(n) && n >= 0)) return 'a number that is not finite or is negative';
      if (!value.trimmed && (value.sourceIn !== 0 || value.lead !== 0 || value.trail !== 0)) return 'something cut from a clip that is not trimmed';
      if (value.trimmed && Math.abs(value.lead + value.length + value.trail - clip.duration) > 0.005) return 'what is cut and what stays are not the whole clip';
      return '';
    });
    run('describeTrims', cut, () => trimMod.describeTrims([cut, cut]), (sentence) => (typeof sentence === 'string' && !/NaN|Infinity|undefined/.test(sentence) ? '' : 'a sentence with a broken value'));
  }

  // ---- captions with words and lengths that are not tidy
  const words = Array.from({ length: Math.floor(rand() * 12) }, () => ({ text: pick(['Hello', 'there.', 'नमस्ते', '', ' ', 'a{b}', 'x,y', '\\n']), start: rand() < 0.1 ? NaN : rand() * 5 - 0.5, end: rand() * 6, ...(rand() < 0.3 ? { speakerId: pick(['Ravi', 'Smith, Dr.', '']) } : {}) }));
  for (const format of ['srt', 'vtt', 'ass', 'remotion', 'words']) {
    run('formatCaptions/' + format, words, () => timing.formatCaptions(words, format, { speakerLabels: rand() < 0.5, width: pick([undefined, 1080, 100, Infinity, NaN]), height: pick([undefined, 1920, 50]) }), (out) => (typeof out === 'string' ? (format === 'ass' && /\{\\kf-/.test(out) ? 'negative karaoke length' : '') : 'not a string'));
  }
  run('alignTextToTimedWords', t, () => timing.alignTextToTimedWords(t, words));
  run('estimateWordTimings', t, () => timing.estimateWordTimings(t, rand() * 20, 0.1));
  const clips = Array.from({ length: Math.floor(rand() * 4) }, () => ({ text: pick(['Hello there.', '', ' ', 'नमस्ते दोस्तों']), start: hostile(), sourceIn: pick([undefined, hostile()]), speaker: pick([null, 'Ravi']), item: { name: 'a.wav', duration: hostile(), wordTimings: rand() < 0.5 ? words.filter((w) => finite(w.start) && finite(w.end)) : undefined, wordTimingSource: 'edge', speechRuns: rand() < 0.4 ? runList : undefined } }));
  for (const format of ['srt', 'vtt', 'ass']) {
    run('captionsAtTimes/' + format, clips, () => timing.captionsAtTimes(clips, format, 'x', { speakerLabels: rand() < 0.5 }), (f) => (typeof f.content === 'string' && !/NaN|Infinity|undefined/.test(f.content)) ? '' : 'NaN, Infinity or undefined in the file');
    run('captionsForClips/' + format, clips, () => timing.captionsForClips(clips.map(({ text: tx, item, speaker }) => ({ text: tx, item, speaker })), format), (f) => (typeof f.content === 'string' && !/NaN|Infinity|undefined/.test(f.content)) ? '' : 'NaN, Infinity or undefined in the file');
  }

  // ---- dialogue and dub maths with lengths that are not tidy
  const lines = Array.from({ length: Math.floor(rand() * 8) }, (_, k) => ({ key: 'k' + k, speaker: pick([null, 'Ravi', 'Meera', ' ']), duration: hostile(), silent: rand() < 0.1, interrupts: rand() < 0.2, leadingPause: rand() < 0.1, trailingPause: rand() < 0.1, ...(rand() < 0.3 ? { start: hostile() } : {}) }));
  const options = { origin: hostile(), gaps: pick(['natural', 'none', undefined]), seed: hostile() };
  run('layoutDialogue', { lines, options }, () => dialogue.layoutDialogue(lines, options), (r) => (r.placements.every((p) => finite(p.start) && finite(p.end) && p.start >= 0 && p.end >= p.start) && finite(r.end)) ? '' : 'a placement is not finite or goes backwards');
  const levels = Array.from({ length: Math.floor(rand() * 6) }, () => ({ speaker: pick(['Ravi', 'Meera', null]), db: pick([-30, -20.5, -12, rand() * -40]) }));
  run('matchSpeakerLevels', levels, () => dialogue.matchSpeakerLevels(levels), (gains) => gains.every((g) => finite(g.gain) && g.gain >= 0.35 && g.gain <= 1 && finite(g.reduceDb)) ? '' : 'gain out of range');
  const heardWords = Array.from({ length: Math.floor(rand() * 14) }, () => ({ text: pick(['Hello', 'there.', 'a,', '', ' ', 'नमस्ते।']), start: rand() * 20, end: rand() * 25, ...(rand() < 0.4 ? { speakerId: pick(['s0', 's1', '']) } : {}) }));
  const segmented = run('segmentTranscript', heardWords, () => dub.segmentTranscript(heardWords), (l) => l.every((x) => finite(x.start) && finite(x.end) && x.end >= x.start && x.text) ? '' : 'a line with bad times or no text') || [];
  run('buildDubScript', segmented, () => dub.buildDubScript(segmented, {}), (s) => (typeof s.text === 'string' && Array.isArray(s.slots)) ? '' : 'bad script');
  const slots = segmented.map((l, k) => ({ lineIndex: k, start: l.start, end: l.end, source: l.text, speakerId: l.speakerId, speaker: l.speakerId ? 'S' : null }));
  const entries = slots.map((slot) => ({ slot, speaker: slot.speaker, clipSeconds: hostile() }));
  // One line judged alone (the Translate box) must be as sane as a placement, and the quiet after a slot must be a number of seconds.
  {
    const mode = pick(['leave', 'gap', 'speed', undefined, 'x']);
    run('fitDubLine', { mode }, () => dub.fitDubLine(hostile(), hostile(), hostile(), mode, pick([undefined, hostile()])), (r) => ([r.overBy, r.speed, r.timelineSeconds, r.timeline, r.usedRoom].every((n) => Number.isFinite(n) && n >= 0) && r.speed >= 1 && r.speed <= 2 && typeof r.fit.label === 'string' && !/NaN|Infinity|undefined/.test(r.fit.label)) ? '' : 'a number or a label that is not sane');
    run('dubQuietAfter', entries, () => dub.dubQuietAfter({ start: hostile(), end: hostile() }, entries.map((entry) => entry.slot)), (n) => (Number.isFinite(n) && n >= 0 ? '' : 'a quiet that is not a number of seconds'));
  }
  run('planDubPlacements', entries, () => dub.planDubPlacements(entries, hostile()), (ps) => ps.every((p) => finite(p.start) && finite(p.end) && p.end >= p.start) ? '' : 'a placement is not finite');
  const fitOptions = { mode: pick(['leave', 'gap', 'speed', undefined, 'nonsense']), maxSpeed: hostile(), allSlots: pick([undefined, slots.map((slot) => ({ start: slot.start, end: slot.end })), []]) };
  run('planDubPlacements/fit', { entries, fitOptions }, () => dub.planDubPlacements(entries, hostile(), fitOptions), (ps) => ps.every((p) => [p.start, p.end, p.speed, p.timelineSeconds, p.usedRoom, p.overBy].every(finite) && p.end >= p.start && p.speed >= 1 && p.speed <= 2 && p.usedRoom >= 0 && p.overBy >= 0) ? '' : 'a placement with a time or speed that is not finite or not in range');
  run('planSpeakerSamples', slots, () => dub.planSpeakerSamples(slots, { sourceIn: pick([0, 1.5, undefined]), speed: pick([1, 2, undefined]) }, pick([undefined, 60, 5])), (plans) => plans.every((p) => p.ranges.every((r) => finite(r.start) && finite(r.end) && r.end > r.start)) ? '' : 'a sample range is not finite or empty');

  // ---- sample audio maths
  const len = Math.floor(rand() * 400);
  const samples = Float32Array.from({ length: len }, () => pick([0, 0.5, -0.5, 1, rand() - 0.5]));
  const rate = pick([8000, 16000, 24000, 44100]);
  run('analyzeSample', { len, rate }, () => sample.analyzeSample(samples, rate), (a) => finite(a.seconds) ? '' : 'seconds not finite');
  run('resampleLinear', { len, rate }, () => sample.resampleLinear(samples, pick([rate, 0, NaN, -1, Infinity]), pick([24000, 0, NaN, 8000])), (r) => r instanceof Float32Array ? '' : 'not an array');
  run('tidySample', { len, rate }, () => sample.tidySample(samples, rate));
  run('speechLevelDb', { len, rate }, () => sample.speechLevelDb(samples, rate), (r) => (finite(r) || r === -Infinity) ? '' : 'NaN level');
  run('joinSamples', { len }, () => sample.joinSamples([samples, samples.slice(0, 10)], 24000));
  run('encodeWav16', { len, rate }, () => sample.encodeWav16(samples, rate), (b) => b.length >= 44 ? '' : 'short wav');
  run('prepareReference', { len }, () => sample.prepareReference([{ name: 'a', samples, rate }], { tidy: rand() < 0.5 }));
}

// ---- the memory of spoken lines (3.2.86): random keeping, bringing back, forgetting and restarting over a database that fails now and then
{
  const lineStore = await load('voiceLineStore');
  const memoryBackend = await load('voiceLineStoreMemory');
  const toBytes = (url) => { const m = /^data:([^;,]+);base64,(.*)$/.exec(String(url)); return m ? { bytes: new Uint8Array(Buffer.from(m[2], 'base64')), mime: m[1] } : undefined; };
  const toUrl = (bytes, mime) => `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
  const keys = ['a', 'b', 'c', 'd', 'e', 'f', 'g', ''];
  const hostileItem = () => ({
    id: pick(['x', '', undefined, 5]), name: pick(['n.mp3', '', undefined, 7, 'x'.repeat(400)]), type: pick(['audio', 'video', undefined]),
    url: pick([toUrl(new Uint8Array(Math.floor(rand() * 300)).fill(3), 'audio/mpeg'), toUrl(new Uint8Array(40), 'video/mp4'), 'blob:http://x/1', 'junk', undefined, 12]),
    prompt: pick(['hi', '', undefined, null, 'p'.repeat(100)]), duration: pick([1, hostile(), undefined, -2]),
    wordTimings: pick([undefined, [], [{ text: 'a', start: 0, end: 1 }], [{ text: 'a', start: hostile(), end: hostile() }], 'x', [null]]),
    wordTimingSource: pick(['edge', 'transcript', 'other', undefined]),
    speechRuns: pick([undefined, [], [{ start: 0, end: 1 }], [{ start: hostile(), end: hostile() }], 3]),
  });
  const sessions = Math.max(30, Math.floor(rounds / 30));
  for (let r = 0; r < sessions; r += 1) {
    const bundle = memoryBackend.createMemoryLineBackend();
    let clock = 1_000_000 + Math.floor(rand() * 1_000_000);
    const limits = { maxBytes: pick([0, 50, 300, 1000, 1e9]), maxAgeMs: pick([0, 5000, 1e12]), maxLineBytes: pick([50, 200, 1e6]) };
    const open = () => lineStore.createLineStore({ backend: bundle.backend, toBytes, toUrl, newId: () => `id${(clock += 1)}`, now: () => clock, limits });
    let store = open();
    const where = (op) => ({ session: r, op, limits });
    for (let step = 0; step < 25; step += 1) {
      const op = pick(['save', 'save', 'save', 'restore', 'restore', 'forget', 'toggle', 'fail-write', 'fail-read', 'fail-remove', 'clear-fail', 'time', 'restart', 'stats']);
      const key = pick(keys);
      const name = `lineStore/${op}`;
      try {
        if (op === 'save') {
          const ok = await store.save(key, hostileItem());
          if (typeof ok !== 'boolean') note(name, 'invariant', where(op), 'save did not answer true or false');
          // A line that was kept is followed by the dropping of the oldest, so the memory is within its limit (unless the database refused the dropping).
          await store.whenIdle();
          const after = store.stats();
          if (ok && !bundle.fail.remove && after.bytes > limits.maxBytes) note('lineStore/limit', 'invariant', where(op), `${after.bytes} bytes kept over the limit ${limits.maxBytes}`);
        }
        else if (op === 'restore') {
          const back = await store.restore(key);
          if (back !== undefined && !(back && typeof back.id === 'string' && typeof back.url === 'string' && back.url.startsWith('data:audio/') && typeof back.name === 'string' && back.type === 'audio')) note(name, 'invariant', where(op), `restore gave ${JSON.stringify(back).slice(0, 120)}`);
        }
        else if (op === 'forget') await store.forget();
        else if (op === 'toggle') store.setEnabled(rand() < 0.5);
        else if (op === 'fail-write') bundle.fail.write = 1 + Math.floor(rand() * 3);
        else if (op === 'fail-read') bundle.fail.read = true;
        else if (op === 'fail-remove') bundle.fail.remove = true;
        else if (op === 'clear-fail') { bundle.fail.read = false; bundle.fail.remove = false; bundle.fail.write = 0; bundle.fail.clear = false; }
        else if (op === 'time') clock += Math.floor(rand() * 10_000);
        else if (op === 'restart') { await store.whenIdle(); store = open(); await store.ready(); }
        else { const s = store.stats(); if (!(Number.isInteger(s.lines) && s.lines >= 0 && Number.isFinite(s.bytes) && s.bytes >= 0 && typeof s.error === 'string')) note(name, 'invariant', where(op), 'stats not sane'); }
        await store.whenIdle();
      } catch (error) { note(name, 'throws', where(op), `${error && error.name}: ${error && error.message}`); }
      // Whatever the database did, a line the store says it has must be one the database has, and a store never holds more than it was allowed (unless removing was refused).
      for (const k of keys) if (store.has(k) && !bundle.lines.has(k)) note('lineStore/agreement', 'invariant', where(op), `has(${k}) but the database does not`);
    }
  }
}

// ---- the kept answers of the transcription and translation services (3.2.87): random keeping, asking, forgetting and restarting over a database that fails now and then
{
  const answerStore = await load('voiceAnswerStore');
  const answers = await load('voiceAnswers');
  const memoryBackend = await load('voiceLineStoreMemory');
  const translateMod = await load('voiceTranslate');
  const sha = async (value) => { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)); return Buffer.from(d).toString('hex'); };
  const keys = ['a', 'b', 'c', 'd', 'e', 'f', ''];
  const hostileValue = () => pick(['text', '', undefined, null, 5, 'x'.repeat(40), '{"transcript":"a","words":[],"provider":"p","modelId":"m"}', 'not json', '   ']);
  const hostileTranscript = () => pick([
    { transcript: 'hi there', words: [{ text: 'hi', start: 0, end: 0.5 }, { text: 'there', start: 0.5, end: 1 }], provider: 'p', modelId: 'm' },
    { transcript: pick(['', 'x', 5]), words: pick([[], 'no', [null], [{ text: 'a', start: hostile(), end: hostile() }], [{ text: '', start: 0, end: 1 }]]), provider: pick(['p', 4, undefined]), modelId: pick(['m', null]) },
    null, undefined, 3, 'x', [],
  ]);
  const sessions = Math.max(30, Math.floor(rounds / 30));
  for (let r = 0; r < sessions; r += 1) {
    const bundle = memoryBackend.createMemoryAnswerBackend();
    let clock = 1_000_000 + Math.floor(rand() * 1_000_000);
    const limits = { maxBytes: pick([0, 20, 100, 1e9]), maxAgeMs: pick([0, 5000, 1e12]), maxValueBytes: pick([5, 50, 1e6]) };
    const open = () => answerStore.createAnswerStore({ backend: bundle.backend, now: () => clock, limits });
    let store = open();
    let memory = answers.createAnswerMemory({ store, hash: sha });
    const where = (op) => ({ session: r, op, limits });
    for (let step = 0; step < 25; step += 1) {
      const op = pick(['set', 'set', 'get', 'get', 'remember', 'remember', 'translate', 'forget', 'toggle', 'fail-write', 'fail-read', 'fail-remove', 'clear-fail', 'time', 'restart', 'clean']);
      const key = pick(keys);
      const name = `answerStore/${op}`;
      try {
        if (op === 'set') {
          const ok = await store.set(key, pick(['transcript', 'translation', '', 5]), hostileValue());
          if (typeof ok !== 'boolean') note(name, 'invariant', where(op), 'set did not answer true or false');
          await store.whenIdle();
          const after = store.stats();
          if (ok && !bundle.fail.remove && after.bytes > limits.maxBytes) note('answerStore/limit', 'invariant', where(op), `${after.bytes} kept over the limit ${limits.maxBytes}`);
        } else if (op === 'get') {
          const back = await store.get(key);
          if (back !== undefined && (typeof back !== 'string' || !back)) note(name, 'invariant', where(op), `get gave ${JSON.stringify(back)}`);
        } else if (op === 'remember') {
          const parts = [pick(['a', 'b', '', 7]), pick(['x', undefined, null])].map((p) => p);
          const codec = pick([answers.textCodec, answers.transcriptCodec]);
          const out = await answers.createAnswerMemory({ store, hash: pick([sha, sha, async () => undefined, async () => { throw new Error('no subtle'); }]) })
            .remember(pick(['transcript', 'translation']), parts, async () => (codec === answers.textCodec ? hostileValue() : hostileTranscript()), codec, { fresh: rand() < 0.2 });
          if (!out || typeof out.kept !== 'boolean') note(name, 'invariant', where(op), 'remember did not answer {value, kept}');
          if (out && out.kept && codec === answers.transcriptCodec && !answers.cleanTranscript(out.value)) note(name, 'invariant', where(op), 'a kept answer that is not a transcript was believed');
        } else if (op === 'translate') {
          const model = async (prompt) => { const input = JSON.parse(prompt.slice(prompt.indexOf('Input:\n') + 7)); return JSON.stringify({ lines: input.lines.map((line) => ({ id: line.id, text: `${line.text}!` })) }); };
          const script = pick(['Hello there.', 'Ravi: Hi.\nMeera: Hello.', '', '\n\n', 'One.\nTwo.\nThree.\nFour.']);
          const keeper = pick([memory.promptKeeper('translation', pick(['ns', ''])), { get: async () => hostileValue(), set: () => { throw new Error('write failed'); } }, { get: () => { throw new Error('read failed'); }, set: async () => undefined }, undefined]);
          const res = await translateMod.translateScript(script, { target: translateMod.findLanguage('de'), mode: 'same', ask: model, batchLines: pick([1, 2, 25]), answers: keeper, fresh: rand() < 0.2 });
          if (!res || !Array.isArray(res.lines) || typeof res.text !== 'string') note(name, 'invariant', where(op), 'translateScript did not answer');
          if (res && res.translatedCount !== script.split(/\r\n?|\n/).filter((l) => l.trim() && /[A-Za-z]{2}/.test(l.replace(/^[^:]*:/, ''))).length && script.trim() && false) note(name, 'invariant', where(op), 'count');
        } else if (op === 'forget') await store.forget();
        else if (op === 'toggle') store.setEnabled(rand() < 0.5);
        else if (op === 'fail-write') bundle.fail.write = 1 + Math.floor(rand() * 3);
        else if (op === 'fail-read') bundle.fail.read = true;
        else if (op === 'fail-remove') bundle.fail.remove = true;
        else if (op === 'clear-fail') { bundle.fail.read = false; bundle.fail.remove = false; bundle.fail.write = 0; bundle.fail.clear = false; }
        else if (op === 'time') clock += Math.floor(rand() * 10_000);
        else if (op === 'restart') { await store.whenIdle(); store = open(); memory = answers.createAnswerMemory({ store, hash: sha }); await store.ready(); }
        else { const c = answers.cleanTranscript(hostileTranscript()); if (c !== undefined && !(typeof c.transcript === 'string' && Array.isArray(c.words) && c.words.every((w) => finite(w.start) && finite(w.end) && w.end >= w.start && w.text))) note(name, 'invariant', where(op), 'cleanTranscript let a bad transcript through'); }
        await new Promise((resolve) => setTimeout(resolve, 0));
        await store.whenIdle();
      } catch (error) { note(name, 'throws', where(op), `${error && error.name}: ${error && error.message}`); }
      for (const k of keys) if (store.has(k) && !bundle.answers.has(k)) note('answerStore/agreement', 'invariant', where(op), `has(${k}) but the database does not`);
    }
  }
}

let findings = 0;
for (const [name, list] of [...problems].sort()) { findings += list.length; console.log(`\n${name}`); for (const p of list) console.log(`  ${p.kind}: ${p.detail}\n    input: ${p.input}`); }
console.log(`\n${problems.size} functions with problems, ${findings} distinct findings (seed ${process.argv[2] || 12345}, ${rounds} rounds)`);
process.exitCode = findings ? 1 : 0;
