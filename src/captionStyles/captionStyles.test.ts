import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCaptions, toAss, buildCueGroups, type TimedWord } from '../services/voiceTiming.ts';
import {
  ARABIC_CAPABLE_FONTS, CAPTION_STYLES, DEFAULT_CAPTION_STYLE_ID, RTL_SAMPLE, STAND_IN_FONTS, applyCaptionOverrides, checkCaptionStyle, getCaptionStyle, glowTextShadow, rtlAdvisedAgainst, rtlNote,
} from './captionStyles.ts';
import {
  ARABIC_FONT, ARABIC_FONT_SCALE, URDU_FONT, arabicScriptFont, assColour, chunkGroupsByWords, drawsInBundledArabicFont, isMostlyArabicScript, isMostlyRtl, renderStyledAss,
} from './captionStylesAss.ts';

const WORDS: TimedWord[] = [
  { text: 'Hello', start: 0.1, end: 0.488 }, { text: 'there', start: 0.5, end: 0.875 },
  { text: 'this', start: 0.9, end: 1.2 }, { text: 'is', start: 1.25, end: 1.4 },
];
const URDU: TimedWord[] = [
  { text: 'یہ', start: 0.1, end: 0.5 }, { text: 'ایک', start: 0.5, end: 0.9 }, { text: 'چھوٹا', start: 0.9, end: 1.3 }, { text: 'ٹیسٹ', start: 1.3, end: 1.8 },
];

const lines = (ass: string, prefix: 'Style:' | 'Dialogue:') => ass.split('\n').filter((line) => line.startsWith(prefix));
const ass = (id: string, width: number, height: number, words = WORDS) => formatCaptions(words, 'ass', { width, height, style: getCaptionStyle(id) });

test('the library has thirty-three looks, each valid, with unique ids and names', () => {
  assert.equal(CAPTION_STYLES.length, 35);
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

test('golden: Dark Box is an opaque box (border style 3); with no way to measure the line it has no fade, because a per-letter box fades into stripes', () => {
  const out = ass('dark-box', 1920, 1080);
  assert.deepEqual(lines(out, 'Style:'), ['Style: Default,Segoe UI,54,&H00FFD17F,&H00FFFFFF,&H00141414,&H00141414,-1,0,0,0,100,100,0,0,3,12,0,2,77,77,70,-1']);
  assert.match(lines(out, 'Dialogue:')[0], /,Default,,0,0,0,,\{\\kf40\}Hello/, 'the line cuts in: no fade tag');
  assert.ok(!out.includes('fad('));
});

test('a look without a box keeps its fade whether or not the line can be measured', () => {
  assert.match(lines(ass('studio-plain', 1920, 1080), 'Dialogue:')[0], /\{\\fad\(140,140\)\}/);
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
  assert.deepEqual(by('good'), ['big-stack', 'blue-block', 'centre-stage', 'clean-white', 'cyan-edge', 'dark-box', 'hot-pink', 'karaoke-rose', 'lantern', 'light-box', 'marker-block', 'newsroom', 'ocean-calm', 'plain-yellow', 'quiet-mono', 'rise', 'soft-halo', 'studio-plain', 'top-banner', 'tube-light', 'violet-glow', 'milk-card', 'pebble'].sort());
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

// ---- Bundled Arabic fonts for the looks whose own font has no Arabic letters (APP-155) ---------------------------------------------

const ARABIC_LINE: TimedWord[] = 'عادات الصباح تجعل يومك'.split(' ').map((text, i) => ({ text, start: i * 0.3, end: i * 0.3 + 0.28 }));
const PERSIAN_LINE: TimedWord[] = 'چای گرم پیش از صبح'.split(' ').map((text, i) => ({ text, start: i * 0.3, end: i * 0.3 + 0.28 }));
const HEBREW_LINE: TimedWord[] = 'שלום עולם יפה'.split(' ').map((text, i) => ({ text, start: i * 0.3, end: i * 0.3 + 0.28 }));
const withFonts = (id: string, words: TimedWord[], bundledFonts: boolean | undefined) => formatCaptions(words, 'ass', { width: 1080, height: 1920, style: getCaptionStyle(id), bundledFonts });

test('the bundled font for a line: the Urdu hand for Urdu, Naskh for Arabic and Persian, none for Hebrew, Latin and mixed text that is mostly Latin', () => {
  assert.equal(arabicScriptFont(URDU.map((w) => w.text).join(' ')), URDU_FONT);
  assert.equal(arabicScriptFont(ARABIC_LINE.map((w) => w.text).join(' ')), ARABIC_FONT);
  assert.equal(arabicScriptFont(PERSIAN_LINE.map((w) => w.text).join(' ')), ARABIC_FONT);
  assert.equal(arabicScriptFont('Nike کے جوتے بہت اچھے ہیں آج'), URDU_FONT, 'a Latin brand name in an Urdu line does not change the font');
  assert.equal(arabicScriptFont(HEBREW_LINE.map((w) => w.text).join(' ')), null, 'the bundled fonts have no Hebrew');
  assert.equal(arabicScriptFont('Hello there this is'), null);
  assert.equal(arabicScriptFont('Hello یہ'), null, 'mostly Latin');
  assert.equal(isMostlyArabicScript('123 !?'), false);
});

test('without the option, or with Latin text, every look is written exactly as before', () => {
  for (const style of CAPTION_STYLES) {
    const plain = formatCaptions(URDU, 'ass', { width: 1080, height: 1920, style });
    assert.equal(formatCaptions(URDU, 'ass', { width: 1080, height: 1920, style, bundledFonts: false }), plain, `${style.id}: false is the same as absent`);
    assert.equal(formatCaptions(URDU, 'ass', { width: 1080, height: 1920, style, arabicFonts: false }), plain, `${style.id}: the old name still reads`);
    // A look without a stand-in is written the same with the option on; a look with a stand-in changes only its Style line (the face and its size),
    // never a Dialogue line, so the words, times and tags of Latin and Hebrew lines are untouched.
    for (const [name, words] of [['Latin', WORDS], ['Hebrew', HEBREW_LINE]] as const) {
      const withOption = formatCaptions(words, 'ass', { width: 1080, height: 1920, style, bundledFonts: true });
      const without = formatCaptions(words, 'ass', { width: 1080, height: 1920, style });
      if (style.bundledFont && name === 'Latin') assert.deepEqual(lines(withOption, 'Dialogue:'), lines(without, 'Dialogue:'), `${style.id}: ${name} events are not touched`);
      else if (style.bundledFont) {
        // The stand-in covers Latin letters only: a Hebrew line says its own face and the look's own size, and is otherwise the same.
        const strip = (line: string) => line.replace(/\\fn[^\\}]*/g, '').replace(/\\fs\d+/g, '').replace(/\{\}/g, '');
        assert.deepEqual(lines(withOption, 'Dialogue:').map(strip), lines(without, 'Dialogue:').map(strip), `${style.id}: ${name} words and times are not touched`);
        const face = style.box && style.rtl !== 'good' ? 'Arial' : style.font; // a box look draws a right-to-left line in Arial (APP-211)
        assert.match(lines(withOption, 'Dialogue:')[0], new RegExp(`\\{\\\\fn${face}\\\\fs\\d+\\}`), `${style.id}: ${name} keeps ${face} at the look's size`);
      } else assert.equal(withOption, without, `${style.id}: ${name} is not touched`);
    }
    if (!drawsInBundledArabicFont(style) && !style.bundledFont) assert.equal(formatCaptions(URDU, 'ass', { width: 1080, height: 1920, style, bundledFonts: true }), plain, `${style.id}: ${style.rtl}${style.box ? ' with a box' : ''} keeps its own font`);
  }
});

test('the looks whose font has no Arabic letters, except the box looks, draw Urdu and Arabic in a bundled font at a size that reads as big as Segoe UI', () => {
  const drawn = CAPTION_STYLES.filter((style) => drawsInBundledArabicFont(style)).map((style) => style.id).sort();
  assert.deepEqual(drawn, ['cinema-low', 'comic-shout', 'ember', 'gold-serif', 'one-word', 'soft-serif', 'sunrise', 'typed', 'yellow-pop']);
  for (const style of CAPTION_STYLES.filter((s) => s.rtl !== 'good' && s.box)) assert.ok(!drawsInBundledArabicFont(style), `${style.id} has a box`);
  const size = Number(/Style: Default,[^,]+,(\d+),/.exec(lines(withFonts('yellow-pop', WORDS, true), 'Style:')[0])![1]);
  assert.equal(size, Math.round(91 * STAND_IN_FONTS.impact.scale), 'Yellow Pop draws its Latin lines in Bebas Neue at a size that makes it as tall as Impact');
  // The Urdu size is the look's own nominal size (91 at 1080x1920) times the font's factor, not the stand-in's size: the Arabic fonts do not grow with Bebas Neue.
  assert.ok(lines(withFonts('yellow-pop', URDU, true), 'Dialogue:')[0].includes(`\\fn${URDU_FONT}\\fs${Math.round(91 * ARABIC_FONT_SCALE[URDU_FONT])}`));
  const urdu = lines(withFonts('sunrise', URDU, true), 'Dialogue:')[0];
  assert.ok(urdu.includes(`{\\fn${URDU_FONT}\\fs${Math.round(Number(/Style: Default,[^,]+,(\d+),/.exec(lines(withFonts('sunrise', URDU, true), 'Style:')[0])![1]) * ARABIC_FONT_SCALE[URDU_FONT])}}`), urdu);
  const arabic = lines(withFonts('sunrise', ARABIC_LINE, true), 'Dialogue:')[0];
  assert.ok(arabic.includes(`{\\fn${ARABIC_FONT}\\fs`), arabic);
  assert.ok(arabic.indexOf('\\fn') < arabic.indexOf('‏'), 'the font tag comes before the right-to-left mark');
});

test('a word that pops resets to the style, so the reset puts the bundled font back; the words and their times are unchanged', () => {
  const events = lines(withFonts('yellow-pop', URDU, true), 'Dialogue:');
  const plain = lines(withFonts('yellow-pop', URDU, undefined), 'Dialogue:');
  assert.equal(events.length, plain.length);
  for (const event of events) assert.match(event, new RegExp(`\\{\\\\r\\\\fn(${URDU_FONT})\\\\fs\\d+\\}`), event);
  assert.deepEqual(events.map((event) => event.split(',').slice(1, 3).join(',')), plain.map((event) => event.split(',').slice(1, 3).join(',')));
  const shown = (list: string[]) => list.map((event) => event.split(',,').slice(1).join(',,').replace(/\{[^}]*\}/g, '')).join(' ');
  assert.equal(shown(events), shown(plain));
});

// ---- Latin stand-ins for the Windows fonts (APP-155) ----------------------------------------------------------------------------------

const STAND_INS: Record<string, { family: string; replaces: string }> = {
  'yellow-pop': { family: 'Bebas Neue', replaces: 'Impact' }, ember: { family: 'Bebas Neue', replaces: 'Impact' }, 'one-word': { family: 'Bebas Neue', replaces: 'Impact' },
  typed: { family: 'Courier Prime', replaces: 'Courier New' },
  'soft-serif': { family: 'Lora', replaces: 'Georgia' }, 'cinema-low': { family: 'Lora', replaces: 'Georgia' },
  'comic-shout': { family: 'Comic Neue', replaces: 'Comic Sans MS' },
  'pen-note': { family: 'Kalam', replaces: 'Segoe Print' },
};

test('exactly the looks that use Impact, Courier New, Georgia, Comic Sans or Segoe Print name a bundled stand-in, and it is the one that fits', () => {
  const named = CAPTION_STYLES.filter((style) => style.bundledFont).map((style) => style.id).sort();
  assert.deepEqual(named, Object.keys(STAND_INS).sort());
  for (const [id, expected] of Object.entries(STAND_INS)) {
    const style = getCaptionStyle(id);
    assert.equal(style.font, expected.replaces, `${id} keeps its Windows font as the fallback`);
    assert.equal(style.bundledFont!.family, expected.family, id);
  }
  // No look that uses one of those five fonts is left without a stand-in.
  for (const style of CAPTION_STYLES.filter((s) => ['Impact', 'Courier New', 'Georgia', 'Comic Sans MS', 'Segoe Print'].includes(s.font))) assert.ok(style.bundledFont, `${style.id} has a stand-in`);
});

test('with the bundled fonts a look with a stand-in names it in its Style line at the scaled size; outline, shadow and padding do not change; without them the look keeps its Windows font', () => {
  for (const [id, expected] of Object.entries(STAND_INS)) {
    const style = getCaptionStyle(id);
    const fields = (text: string) => lines(text, 'Style:')[0].replace('Style: Default,', '').split(',');
    const without = fields(withFonts(id, WORDS, undefined));
    const withOption = fields(withFonts(id, WORDS, true));
    assert.equal(without[0], expected.replaces, `${id}: without the fonts it is the Windows font`);
    assert.equal(withOption[0], expected.family, `${id}: with the fonts it is the stand-in`);
    assert.equal(Number(withOption[1]), Math.round(Number(without[1]) * style.bundledFont!.scale), `${id}: the size is scaled so the stand-in is as tall`);
    // Outline (index 16), shadow (17) and the margins (19-21) stay exactly as they were: only the face and its size change.
    assert.deepEqual(withOption.slice(2, 16), without.slice(2, 16), `${id}: colours, bold, italic and spacing`);
    assert.deepEqual(withOption.slice(16), without.slice(16), `${id}: outline, shadow, alignment and margins`);
  }
});

test('a right-to-left line in Pen Note keeps Arial at the look\'s own size when the stand-in makes the Style line bigger', () => {
  const style = getCaptionStyle('pen-note');
  const baseSize = Number(/Style: Default,[^,]+,(\d+),/.exec(lines(withFonts('pen-note', WORDS, undefined), 'Style:')[0])![1]);
  const plainUrdu = lines(withFonts('pen-note', URDU, undefined), 'Dialogue:')[0];
  const urdu = lines(withFonts('pen-note', URDU, true), 'Dialogue:')[0];
  assert.ok(plainUrdu.includes('{\\fnArial}'), plainUrdu);
  assert.ok(urdu.includes(`{\\fnArial\\fs${baseSize}}`), urdu);
  assert.ok(!drawsInBundledArabicFont(style), 'a box look does not use the bundled Arabic fonts (APP-211)');
});

test('the old option name still turns the stand-ins on', () => {
  const viaOld = formatCaptions(WORDS, 'ass', { width: 1080, height: 1920, style: getCaptionStyle('typed'), arabicFonts: true });
  assert.equal(viaOld, withFonts('typed', WORDS, true));
});

test('a bundled font that is not in the manifest, or a scale out of range, is refused by the look check', () => {
  const style = getCaptionStyle('typed');
  assert.deepEqual(checkCaptionStyle({ ...style, bundledFont: { family: 'Papyrus', scale: 1 } }), ['Papyrus is not one of the bundled stand-in fonts']);
  assert.deepEqual(checkCaptionStyle({ ...style, bundledFont: { family: 'Courier Prime', scale: 3 } }), ['bundledFont scale must be 0.8 to 1.6']);
});

test('a rounded or faded box line is measured in the font it is drawn in: the stand-in with the bundled fonts, the Windows font without', () => {
  const asked: string[] = [];
  const measureLine = (_text: string, font: { family: string }) => { asked.push(font.family); return { width: 500, baseline: 70, ascent: 60, descent: 20 }; };
  formatCaptions(WORDS, 'ass', { width: 1080, height: 1920, style: getCaptionStyle('pen-note'), bundledFonts: true, measureLine });
  formatCaptions(WORDS, 'ass', { width: 1080, height: 1920, style: getCaptionStyle('pen-note'), measureLine });
  assert.ok(asked.length >= 2);
  assert.deepEqual([...new Set(asked.slice(0, asked.length / 2))], ['Kalam']);
  assert.deepEqual([...new Set(asked.slice(asked.length / 2))], ['Segoe Print']);
});

test('the picker says a look is drawn in a bundled font only where the render has the fonts and the look is not a box look', () => {
  assert.equal(rtlNote({ rtl: 'fallback' }, true), 'Urdu and Arabic: drawn in a bundled Arabic font');
  assert.equal(rtlNote({ rtl: 'avoid' }, true), 'Urdu and Arabic: drawn in a bundled Arabic font');
  assert.equal(rtlNote({ rtl: 'fallback', box: { colour: '#000000', padding: 20 } }, true), 'Urdu and Arabic: drawn in Arial, in a clean box', 'a box look without Arabic letters keeps its box clean with one system face (APP-211)');
  assert.equal(rtlNote({ rtl: 'fallback' }, false), 'Urdu and Arabic: shown in a substitute font');
  assert.equal(rtlNote({ rtl: 'good' }, true), 'Urdu and Arabic: drawn in this look');
  assert.equal(rtlAdvisedAgainst({ rtl: 'avoid' }), true);
  assert.equal(rtlAdvisedAgainst({ rtl: 'avoid' }, true), false, 'Typed is fine once a bundled font replaces Courier New');
  assert.equal(rtlAdvisedAgainst({ rtl: 'fallback' }, true), false);
});

// ---- Glow looks (plan 46, APP-155) ----------------------------------------------------------------------------------------------

const GLOW_IDS = ['lantern', 'soft-halo', 'tube-light'];

test('three looks have a glow, and only those: the others are written exactly as before, with no glow style and no second layer', () => {
  assert.deepEqual(CAPTION_STYLES.filter((style) => style.glow).map((style) => style.id).sort(), GLOW_IDS);
  for (const style of CAPTION_STYLES.filter((s) => !s.glow)) {
    const out = formatCaptions(WORDS, 'ass', { width: 1080, height: 1920, style });
    assert.doesNotMatch(out, /^Style: Glow,/m, style.id);
    assert.ok(lines(out, 'Dialogue:').every((line) => line.startsWith('Dialogue: 0,') && line.includes(',Default,')), `${style.id} has only layer 0 lines`);
  }
});

test('golden: Tube Light writes a glow copy of the line under the sharp, sweeping line', () => {
  const out = ass('tube-light', 1080, 1920);
  assert.deepEqual(lines(out, 'Style:'), [
    'Style: Default,Segoe UI,75,&H00FFF97D,&H00FFFFFF,&H00B67700,&H80000000,-1,0,0,0,100,100,0,0,1,2,0,2,43,43,384,-1',
    'Style: Glow,Segoe UI,75,&H00FFB700,&H00FFB700,&H00FFB700,&H00FFB700,-1,0,0,0,100,100,0,0,1,26,0,2,43,43,384,-1',
  ]);
  assert.deepEqual(lines(out, 'Dialogue:'), [
    'Dialogue: 0,0:00:00.10,0:00:01.40,Glow,,0,0,0,,{\\blur21\\1a&H33&\\3a&H33&}Hello there this is',
    'Dialogue: 1,0:00:00.10,0:00:01.40,Default,,0,0,0,,{\\kf40}Hello {\\kf40}there {\\kf35}this {\\kf15}is',
  ]);
});

test('the glow copy does not sweep, but fades with the line; a look that fades keeps both lines in step', () => {
  for (const id of ['soft-halo', 'lantern']) {
    const [glowLine, mainLine] = lines(ass(id, 1080, 1920), 'Dialogue:');
    assert.match(glowLine, /^Dialogue: 0,.*,Glow,/, id);
    assert.match(mainLine, /^Dialogue: 1,.*,Default,/, id);
    assert.ok(glowLine.includes('{\\fad(140,140)}') && mainLine.includes('{\\fad(140,140)}'), `${id}: both lines fade in and out together`);
    assert.doesNotMatch(glowLine, /\\kf/, `${id}: the glow copy is static`);
    assert.equal(glowLine.split(',,').slice(1).join(',,').split('}').pop(), 'Hello there this is', id);
  }
});

test('a glow look keeps every word, in the same time, in both lines, and the glow copy carries the right-to-left mark of an Urdu line', () => {
  for (const id of GLOW_IDS) {
    const events = lines(ass(id, 1080, 1920, URDU), 'Dialogue:');
    assert.equal(events.length % 2, 0, id);
    for (let i = 0; i < events.length; i += 2) {
      const [glowLine, mainLine] = [events[i], events[i + 1]];
      assert.equal(glowLine.split(',').slice(1, 3).join(','), mainLine.split(',').slice(1, 3).join(','), `${id}: same start and end`);
      assert.ok(glowLine.includes('‏') && mainLine.includes('‏'), `${id}: both lines start right to left`);
    }
    const shown = events.map((event) => event.split(',,').slice(1).join(',,').replace(/\{[^}]*\}/g, '')).join(' ');
    for (const word of URDU) assert.ok(shown.includes(word.text), `${id} lost ${word.text}`);
  }
});

test('a glow is ignored when a look also has a box, and the check refuses a bad glow', () => {
  const tube = getCaptionStyle('tube-light');
  const withBox = { ...tube, box: { colour: '#141414', padding: 22 } };
  assert.doesNotMatch(renderStyledAss(buildCueGroups(WORDS), { width: 1080, height: 1920 }, withBox), /Glow/);
  assert.match(checkCaptionStyle(withBox).join(' '), /glow or a box, not both/);
  assert.match(checkCaptionStyle({ ...tube, glow: { colour: 'blue', radius: 30, strength: 50 } }).join(' '), /glow colour/);
  assert.match(checkCaptionStyle({ ...tube, glow: { colour: '#00B7FF', radius: 90, strength: 50 } }).join(' '), /glow radius/);
  assert.match(checkCaptionStyle({ ...tube, glow: { colour: '#00B7FF', radius: 30, strength: 0 } }).join(' '), /glow strength/);
  for (const style of CAPTION_STYLES.filter((s) => s.glow)) assert.deepEqual(checkCaptionStyle(style), [], style.id);
});

test('the picker tile shows the glow as text shadows, and a look without one gets none', () => {
  assert.equal(glowTextShadow(getCaptionStyle('clean-white'), 20), '');
  const shadow = glowTextShadow(getCaptionStyle('tube-light'), 20);
  assert.match(shadow, /^0 0 7px rgba\(0,183,255,0\.8\), 0 0 14px rgba\(0,183,255,0\.48\)$/);
  assert.match(glowTextShadow({ glow: { colour: '#FFFFFF', radius: 5, strength: 50 } }, 4), /^0 0 2px /, 'never thinner than 2 px');
});
