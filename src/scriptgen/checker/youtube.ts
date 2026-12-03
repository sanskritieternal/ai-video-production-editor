// The YouTube metadata extra (check_youtube in check_project.py). The limits are numbers (types.ts YoutubeLimits): the defaults are the ones
// that file hard-codes, so the two checkers agree until the Library's YouTube extra changes a number (APP-247). The words of a message are
// the generator's own; only the numbers in them follow the limits.
import { DEFAULT_YOUTUBE_LIMITS, type YoutubeLimits } from '../types.ts';
import { commas, numberWord } from '../extraLimits.ts';
import { plen, pyRe, splitLines, utf8Length } from './py.ts';
import { get, section, tableRows, type Dict, type Shot } from './text.ts';

const F = 'Extras/YouTube_Metadata.md';
const titleCase = (name: string): string => name.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');

export const checkYoutube = (text: string | undefined, brief: Dict, bible: string, shots: Shot[], perScene: Map<number, number>, E: string[], W: string[], limits: YoutubeLimits = DEFAULT_YOUTUBE_LIMITS): void => {
  if (text === undefined) return;
  const parts = text.split(/^## +/m);
  const sec = new Map<string, string>();
  for (const x of parts.slice(1)) {
    const at = x.indexOf('\n');
    sec.set((at < 0 ? x : x.slice(0, at)).trim().toLowerCase(), at < 0 ? '' : x.slice(at + 1));
  }
  const block = (name: string): string => {
    if (!sec.has(name)) { E.push(`${F}: section '## ${titleCase(name)}' is missing`); return ''; }
    const m = pyRe('```[^\\n]*\\n(.*?)\\n```', 's').exec(sec.get(name)!);
    if (!m) { E.push(`${F}: section '${name}' has no fenced block`); return ''; }
    return m[1].trim();
  };
  const titlesB = block('titles');
  const desc = block('description');
  const tagsB = block('tags');
  const thumb = block('thumbnail');
  const pinned = block('pinned comment');
  const settings = block('upload settings');
  if (!sec.has('to decide by hand')) E.push(`${F}: section '## To decide by hand' is missing`);
  if (pyRe('<[^<>\\n]{2,60}>').test([titlesB, desc, tagsB, thumb, pinned, settings].join('\n'))) E.push(`${F}: a <...> placeholder from the form is left in`);
  // titles
  const titles = splitLines(titlesB).filter((l) => l.trim()).map((l) => l.replace(pyRe('^\\d+\\.\\s*'), '').trim());
  if (titlesB && titles.length !== 3) E.push(`${F}: needs exactly three titles, found ${titles.length}`);
  titles.forEach((ti, index) => {
    const n = plen(ti);
    if (n > limits.titleMax) E.push(`${F}: title ${index + 1} is ${n} characters; YouTube allows ${limits.titleMax}`);
    else if (n > limits.titleWarn) W.push(`${F}: title ${index + 1} is ${n} characters; over ${limits.titleWarn} is usually cut off`);
  });
  // description
  if (plen(desc) > limits.descriptionMax) E.push(`${F}: description is ${plen(desc)} characters; YouTube allows ${commas(limits.descriptionMax)}`);
  else if (utf8Length(desc) > limits.descriptionMax) W.push(`${F}: description is ${utf8Length(desc)} bytes; the YouTube API counts ${commas(limits.descriptionMax)} bytes, so it may be refused`);
  // chapters
  const got = [...desc.matchAll(pyRe('(?m)^(\\d{1,3}):(\\d\\d)\\s+(\\S.*)$', 'g'))].map((m) => [Number(m[1]) * 60 + Number(m[2]), m[3].trim()] as [number, string]);
  const spsParsed = Number(get(brief, 'secondsPerShot') || '0');
  const sps = Number.isNaN(spsParsed) ? 0 : spsParsed;
  const want: number[] = [];
  for (const r of tableRows(section(bible, '13. Chapters'))) {
    const m = pyRe('(\\d+)\\s*[–-]\\s*(\\d+)').exec(r.length > 1 ? r[1] : '');
    if (m) {
      const a = Number(m[1]);
      let sum = 0;
      for (let n = 1; n < a; n += 1) sum += perScene.get(n) ?? 0;
      want.push(sum);
    }
  }
  const total = [...perScene.values()].reduce((sum, x) => sum + x, 0);
  if (desc) {
    if (got.length < limits.chaptersMin) E.push(`${F}: description needs at least ${numberWord(limits.chaptersMin)} chapter lines (MM:SS Title); found ${got.length}`);
    else {
      const secs = got.map((g) => g[0]);
      if (secs[0] !== 0) E.push(`${F}: the first chapter must be 00:00`);
      const sorted = [...secs].sort((a, b) => a - b);
      if (secs.some((v, i) => v !== sorted[i]) || new Set(secs).size !== secs.length) E.push(`${F}: chapter times must rise`);
      const ends = [...secs.slice(1), total];
      secs.forEach((a, i) => { if (ends[i] - a < limits.chapterMinSeconds) E.push(`${F}: the chapter at ${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')} is shorter than ${limits.chapterMinSeconds} seconds`); });
      if (want.length && sps && (secs.length !== want.length || secs.some((v, i) => v !== want[i]))) {
        const show = want.map((w) => `${String(Math.floor(Math.trunc(w) / 60)).padStart(2, '0')}:${String(Math.trunc(w) % 60).padStart(2, '0')}`).join(', ');
        E.push(`${F}: chapter times do not match bible §13 and the shots; expected ${show}`);
      }
    }
  }
  // links
  const urlRe = () => pyRe('https?://[^\\s|)]+', 'g');
  const known = new Set(section(bible, '14. Research sources')?.match(urlRe()) ?? []);
  for (const u of desc.match(urlRe()) ?? []) if (!known.has(u.replace(/[.,]+$/, ''))) E.push(`${F}: link not in bible §14: ${u}`);
  // hashtags
  const tagsH = desc.match(pyRe('(?<!\\S)#\\S+', 'g')) ?? [];
  if (tagsH.length > limits.hashtagsIgnoredOver) E.push(`${F}: ${tagsH.length} hashtags; over ${limits.hashtagsIgnoredOver} and YouTube ignores all of them`);
  else if (tagsH.length > limits.hashtagsWarnOver) W.push(`${F}: ${tagsH.length} hashtags; ${limits.hashtagsWarnOver === 5 ? 'three to five' : `${limits.hashtagsWarnOver} at most`} is enough`);
  // tags
  const tags = tagsB.replace(/\n/g, ',').split(',').map((x) => x.trim()).filter(Boolean);
  const cost = tags.reduce((sum, x) => sum + plen(x) + (x.includes(' ') ? 2 : 0), 0) + Math.max(tags.length - 1, 0);
  if (cost > limits.tagsMax) E.push(`${F}: tags use ${cost} characters; YouTube allows ${limits.tagsMax}`);
  if (tags.length && !(tags.length >= limits.tagsAimMin && tags.length <= limits.tagsAimMax)) W.push(`${F}: ${tags.length} tags; ${numberWord(limits.tagsAimMin)} to ${numberWord(limits.tagsAimMax)} is the aim`);
  // thumbnail + settings
  const kv = new Map<string, string>();
  for (const l of splitLines(`${thumb}\n${settings}`)) {
    const at = l.indexOf(':');
    if (at >= 0) kv.set(l.slice(0, at).trim(), l.slice(at + 1).trim());
  }
  const nums = new Set(shots.map((s) => get(s.fields, 'shot')));
  if (thumb && !nums.has(kv.get('basedOnShot') ?? '')) E.push(`${F}: basedOnShot '${kv.get('basedOnShot') ?? ''}' is not a shot number in 5_Shots.md`);
  for (const k of ['thumbnailText', 'thumbnailPrompt']) if (thumb && !kv.get(k)) E.push(`${F}: ${k} is empty`);
  if (settings) {
    if (!['yes', 'no'].includes(kv.get('madeForKids') ?? '')) E.push(`${F}: madeForKids must be yes or no`);
    if (!['required', 'not required', 'decide at upload'].includes(kv.get('aiDisclosure') ?? '')) E.push(`${F}: aiDisclosure must be required, not required, or decide at upload`);
    for (const k of ['videoLanguage', 'category', 'madeForKidsReason', 'aiDisclosureReason']) if (!kv.get(k)) E.push(`${F}: ${k} is empty`);
  }
};

