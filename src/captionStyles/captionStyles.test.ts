import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCaptions, toAss, buildCueGroups, type TimedWord } from '../services/voiceTiming.ts';
import {
  ARABIC_CAPABLE_FONTS, CAPTION_STYLES, DEFAULT_CAPTION_STYLE_ID, RTL_SAMPLE, applyCaptionOverrides, checkCaptionStyle, getCaptionStyle, rtlNote,
} from './captionStyles.ts';
import { assColour, chunkGroupsByWords, isMostlyRtl, renderStyledAss } from './captionStylesAss.ts';

const WORDS: TimedWord[] = [
  { text: 'Hello', start: 0.1, end: 0.488 }, { text: 'there', start: 0.5, end: 0.875 },
  { text: 'this', start: 0.9, end: 1.2 }, { text: 'is', start: 1.25, end: 1.4 },
];
const URDU: TimedWord[] = [
  { text: 'یہ', start: 0.1, end: 0.5 }, { text: 'ایک', start: 0.5, end: 0.9 }, { text: 'چھوٹا', start: 0.9, end: 1.3 }, { text: 'ٹیسٹ', start: 1.3, end: 1.8 },
];

const lines = (ass: string, prefix: 'Style:' | 'Dialogue:') => ass.split('\n').filter((line) => line.startsWith(prefix));
const ass = (id: string, width: number, height: number, words = WORDS) => formatCaptions(words, 'ass', { width, height, style: getCaptionStyle(id) });

test('the library has thirty looks, each valid, with unique ids and names', () => {
  assert.equal(CAPTION_STYLES.length, 30);
  for (const style of CAPTION_STYLES) assert.deepEqual(checkCaptionStyle(style), [], style.id);
  assert.equal(new Set(CAPTION_STYLES.map((style) => style.id)).size, CAPTION_STYLES.length);
  assert.equal(new Set(CAPTION_STYLES.map((style) => style.name)).size, CAPTION_STYLES.length);
  assert.ok(CAPTION_STYLES.some((style) => style.id === DEFAULT_CAPTION_STYLE_ID));
  assert.ok(CAPTION_STYLES.every((style) => style.renderer === 'ass'), 'the first change ships only ASS looks');
});

test('no look is named after the reference product or its creators', () => {
  const banned = /veo|zea|marker ink|handwritten doodle|doodle|chalk|blueprint|explosive|retro gaming|shadow pop|pink pop|bold impact|classic|neon|minimalist|vibrant|hype/i;
  for (const style of CAPTION_STYLES) assert.doesNotMatch(style.name, banned, style.name);
});

test('a look that is not found falls back to the default', () => {
  assert.equal(getCaptionStyle('nope').id, DEFAULT_CAPTION_STYLE_ID);
  assert.equal(getCaptionStyle(null).id, DEFAULT_CAPTION_STYLE_ID);
});

test('without a style toAss writes the old single look, and a style changes only the look', () => {
  const groups = buildCueGroups(WORDS);
  const plain = toAss(groups, { width: 1920, height: 1080 });
  assert.equal(toAss(groups, { width: 1920, height: 1080, style: undefined }), plain);
  assert.match(plain, /Style: Default,Arial,58,&H0000E5FF,/);
  assert.match(plain, /\{\\kf40\}Hello/);
  assert.notEqual(ass('dark-box', 1920, 1080), plain);
});

test('golden: Clean White, landscape and vertical', () => {
  assert.deepEqual(lines(ass('clean-white', 1920, 1080), 'Style:'), ['Style: Default,Segoe UI,58,&H004DE1FF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,3,0,2,77,77,70,-1']);
  assert.deepEqual(lines(ass('clean-white', 1080, 1920), 'Style:'), ['Style: Default,Segoe UI,70,&H004DE1FF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,4,0,2,43,43,384,-1']);
  assert.deepEqual(lines(ass('clean-white', 1920, 1080), 'Dialogue:'), ['Dialogue: 0,0:00:00.10,0:00:01.40,Default,,0,0,0,,{\\kf40}Hello {\\kf40}there {\\kf35}this {\\kf15}is']);
});

test('golden: Marker Block writes one event per word with a block behind the word being said', () => {
  assert.deepEqual(lines(ass('marker-block', 1080, 1920), 'Dialogue:'), [
    'Dialogue: 0,0:00:00.10,0:00:00.50,Default,,0,0,0,,{\\1c&H000000&\\3c&H00D4FF&\\bord12}Hello{\\r} there this is',
    'Dialogue: 0,0:00:00.50,0:00:00.90,Default,,0,0,0,,Hello {\\1c&H000000&\\3c&H00D4FF&\\bord12}there{\\r} this is',
    'Dialogue: 0,0:00:00.90,0:00:01.25,Default,,0,0,0,,Hello there {\\1c&H000000&\\3c&H00D4FF&\\bord12}this{\\r} is',
    'Dialogue: 0,0:00:01.25,0:00:01.40,Default,,0,0,0,,Hello there this {\\1c&H000000&\\3c&H00D4FF&\\bord12}is{\\r}',
  ]);
});

test('golden: Yellow Pop is upper case, centred, three words at a time, with a pop on each new line', () => {
  const out = ass('yellow-pop', 1080, 1920);
  assert.deepEqual(lines(out, 'Style:'), ['Style: Default,Impact,91,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,8,0,5,43,43,0,-1']);
  const events = lines(out, 'Dialogue:');
  assert.equal(events.length, 4);
  assert.match(events[0], /\{\\fscx85\\fscy85\\t\(0,140,\\fscx100\\fscy100\)\}\{\\1c&H00D4FF&\\fscx115\\fscy115\}HELLO\{\\r\} THERE THIS$/);
  assert.match(events[3], /,IS\{\\r\}$|\}IS\{\\r\}$/);
});

test('golden: Dark Box is an opaque box (border style 3) with a fade', () => {
  const out = ass('dark-box', 1920, 1080);
  assert.deepEqual(lines(out, 'Style:'), ['Style: Default,Segoe UI,54,&H00FFD17F,&H00FFFFFF,&H00141414,&H00141414,-1,0,0,0,100,100,0,0,3,12,0,2,77,77,70,-1']);
  assert.match(lines(out, 'Dialogue:')[0], /\{\\fad\(140,140\)\}\{\\kf40\}Hello/);
});

test('Rise slides up from below the resting place, and the resting place is the bottom margin', () => {
  const event = lines(ass('rise', 1080, 1920), 'Dialogue:')[0];
  assert.match(event, /\{\\move\(540,1576,540,1536,0,160\)\}/);
});

test('Typed shows the line so far, one more word each time', () => {
  const events = lines(ass('typed', 1080, 1920), 'Dialogue:');
  assert.deepEqual(events.map((event) => event.split(',,').pop()), ['Hello', 'Hello there', 'Hello there this', 'Hello there this is']);
});

test('every look gives events that are in order, never end before they start and never lose a word', () => {
  for (const style of CAPTION_STYLES) {
    for (const [w, h] of [[1920, 1080], [1080, 1920], [1080, 1080]]) {
      const out = formatCaptions(WORDS, 'ass', { width: w, height: h, style });
      assert.ok(out.includes(`PlayResX: ${w}`) && out.includes(`PlayResY: ${h}`), style.id);
      const events = lines(out, 'Dialogue:');
      assert.ok(events.length >= 1, style.id);
      let previous = -1;
      for (const event of events) {
        const [, start, end] = event.split(',');
        const toSeconds = (value: string) => { const [hh, mm, rest] = value.split(':'); return Number(hh) * 3600 + Number(mm) * 60 + Number(rest); };
        assert.ok(toSeconds(end) > toSeconds(start), `${style.id}: ${event}`);
        assert.ok(toSeconds(start) >= previous - 1e-9, `${style.id} out of order`);
        previous = toSeconds(start);
      }
      const shown = events.map((event) => event.split(',,').pop() ?? '').join(' ').replace(/\{[^}]*\}/g, '').toLowerCase();
      for (const word of WORDS) assert.ok(shown.includes(word.text.toLowerCase()), `${style.id} lost "${word.text}"`);
    }
  }
});

test('Urdu keeps its words in reading order and is not changed by the upper-case looks', () => {
  for (const id of ['clean-white', 'yellow-pop', 'marker-block']) {
    const out = ass(id, 1080, 1920, URDU).replace(/\{[^}]*\}/g, '');
    for (const word of URDU) assert.ok(out.includes(word.text), `${id} lost ${word.text}`);
    assert.ok(out.indexOf('یہ') < out.indexOf('ٹیسٹ'), `${id} reordered the words`);
  }
});

test('words per line splits a cue and gives each piece the time of its first word', () => {
  const groups = buildCueGroups(WORDS);
  const pieces = chunkGroupsByWords(groups, 2);
  assert.equal(pieces.length, 2);
  assert.deepEqual(pieces.map((piece) => piece.cue.text), ['Hello there', 'this is']);
  assert.equal(pieces[0].cue.start, 0.1);
  assert.equal(pieces[0].cue.end, 0.9);
  assert.equal(pieces[1].cue.start, 0.9);
  assert.equal(pieces[1].cue.end, 1.4);
  assert.equal(chunkGroupsByWords(groups, 10)[0], groups[0]);
});

test('colours are converted from #RRGGBB to ASS blue-green-red order, and bad input becomes white', () => {
  assert.equal(assColour('#FF0000'), '&H000000FF');
  assert.equal(assColour('#336699'), '&H00996633');
  assert.equal(assColour('#000000', 128), '&H80000000');
  assert.equal(assColour('red'), '&H00FFFFFF');
});

test('text with braces, backslashes or commas cannot break the file', () => {
  const words: TimedWord[] = [{ text: '{\\an8}Hi,', start: 0, end: 0.5 }, { text: 'a\\b', start: 0.5, end: 1 }];
  for (const id of ['clean-white', 'marker-block', 'typed']) {
    const out = ass(id, 1920, 1080, words);
    for (const event of lines(out, 'Dialogue:')) {
      const text = event.split(',,').slice(1).join(',,').replace(/\{\\[^}]*\}/g, '');
      assert.ok(!/[{}]/.test(text), `${id}: ${event}`);
    }
  }
});

test('overrides change colours, size, position and words per line, and ignore bad values', () => {
  const base = getCaptionStyle('clean-white');
  const next = applyCaptionOverrides(base, { primary: '#00ff00', highlight: 'nope', size: 99, position: 'top', wordsPerLine: 0, uppercase: true });
  assert.equal(next.primary, '#00FF00');
  assert.equal(next.highlight, base.highlight);
  assert.equal(next.size, 14);
  assert.equal(next.position, 'top');
  assert.equal(next.wordsPerLine, 1);
  assert.equal(next.uppercase, true);
  assert.equal(applyCaptionOverrides(base, null), base);
});

test('a look marked canvas is not drawn by the ASS writer (it falls back to the old look)', () => {
  const canvas = { ...getCaptionStyle('clean-white'), renderer: 'canvas' as const };
  const groups = buildCueGroups(WORDS);
  assert.equal(toAss(groups, { width: 1920, height: 1080, style: canvas }), toAss(groups, { width: 1920, height: 1080 }));
  assert.notEqual(renderStyledAss(groups, { width: 1920, height: 1080 }, canvas), '');
});

test('every look says what it does with Urdu and Arabic, and the flags match what burning real lines showed', () => {
  const by = (flag: string) => CAPTION_STYLES.filter((style) => style.rtl === flag).map((style) => style.id).sort();
  assert.deepEqual(by('good'), ['big-stack', 'blue-block', 'centre-stage', 'clean-white', 'cyan-edge', 'dark-box', 'hot-pink', 'karaoke-rose', 'light-box', 'marker-block', 'newsroom', 'ocean-calm', 'plain-yellow', 'quiet-mono', 'rise', 'studio-plain', 'top-banner', 'violet-glow']);
  assert.deepEqual(by('fallback'), ['cinema-low', 'comic-shout', 'ember', 'gold-serif', 'green-slate', 'one-word', 'pen-note', 'soft-serif', 'sunrise', 'terminal', 'yellow-pop']);
  assert.deepEqual(by('avoid'), ['typed']);
  assert.equal(by('good').length + by('fallback').length + by('avoid').length, CAPTION_STYLES.length);
});

test('a look whose font has no Arabic letters is never "good", and the rule is checked for anyone adding a look', () => {
  for (const style of CAPTION_STYLES) {
    if (!ARABIC_CAPABLE_FONTS.includes(style.font)) assert.notEqual(style.rtl, 'good', `${style.id} uses ${style.font}`);
    assert.deepEqual(checkCaptionStyle(style), [], style.id);
  }
  const base = CAPTION_STYLES[0];
  assert.match(checkCaptionStyle({ ...base, font: 'Impact', rtl: 'good' }).join(' '), /has no Arabic letters/);
  assert.match(checkCaptionStyle({ ...base, rtl: 'maybe' as never }).join(' '), /rtl must be/);
});

test('the picker note says it in plain words', () => {
  assert.equal(rtlNote({ rtl: 'good' }), 'Urdu and Arabic: drawn in this look');
  assert.equal(rtlNote({ rtl: 'fallback' }), 'Urdu and Arabic: shown in a substitute font');
  assert.match(rtlNote({ rtl: 'avoid' }), /not advised/);
  assert.equal(isMostlyRtl(RTL_SAMPLE), true);
});
