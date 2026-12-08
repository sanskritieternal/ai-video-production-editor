// Structure and frame (check_structure in check_project.py). Only for briefs that name a structure; the beats come from the Library.
import { fmtFixed0, fmtG, pyFloat, pyRe, sortedStrings, words } from './py.ts';
import { CARD } from './appQa.ts';
import { get, section, shotSeconds, tableRows, type Dict, type Shot } from './text.ts';
import type { CheckContext } from './core.ts';

type Beat = { name: string; lo: number; hi: number; plus: boolean; card: string };

export const checkStructure = (brief: Dict, bible: string, shots: Shot[], E: string[], W: string[], ctx: CheckContext): void => {
  const name = get(brief, 'structure').trim();
  if (!name) return;
  const found = ctx.structures.find((structure) => structure.id.toLowerCase() === name.toLowerCase());
  if (!found) {
    const have = ctx.structures.length ? sortedStrings(ctx.structures.map((structure) => structure.id).filter((id) => id !== 'README')).join(', ') : 'none';
    E.push(`1_Brief.md: structure '${name}' is not a file in Structures/ (available: ${have})`);
    return;
  }
  const beats: Beat[] = found.beats.map((b) => ({ name: b.name, lo: b.shareMin, hi: b.shareMax, plus: b.chapters === '1+', card: b.card }));
  if (!beats.length) { E.push(`Structures/${name}.md has no beats table the checker can read`); return; }
  const chapters: Array<[string, number, number]> = [];
  for (const r of tableRows(section(bible, '13. Chapters'))) {
    const m = pyRe('(\\d+)\\s*[–-]\\s*(\\d+)').exec(r.length > 1 ? r[1] : '');
    if (m) chapters.push([r[0], Number(m[1]), Number(m[2])]);
  }
  const spsRaw = pyFloat(get(brief, 'secondsPerShot') || '0');
  const lengthRaw = pyFloat(get(brief, 'lengthSeconds') || '0');
  if (spsRaw === null || lengthRaw === null) return;
  const sps = spsRaw;
  const length = lengthRaw;
  const short = length > 0 && length < ctx.frameMinSeconds;
  const nb = beats.length;
  const nc = chapters.length;
  const plus = beats.flatMap((b, i) => (b.plus ? [i] : []));
  if (short) return;
  if (nc < nb || (nc > nb && plus.length !== 1)) {
    E.push(`3_Production_Bible.md §13: structure '${name}' has ${nb} beats, so it needs ${plus.length === 1 ? 'at least ' : ''}${nb} chapters; found ${nc}`);
    return;
  }
  // which beat each chapter belongs to
  const extra = nc - nb;
  const owner: number[] = [];
  beats.forEach((b, i) => { const count = 1 + (plus.length && i === plus[0] ? extra : 0); for (let k = 0; k < count; k += 1) owner.push(i); });
  const cards = new Map<number, [string, string]>();
  shots.forEach((s, idx) => {
    const m = CARD.exec(get(s.fields, 'description'));
    if (m) cards.set(idx, [m[1], m[2] || '']);
  });
  const firstOfScene = new Map<number, number>();
  shots.forEach((s, idx) => { if (!firstOfScene.has(s.scene)) firstOfScene.set(s.scene, idx); });
  const expected = new Map<number, [string, string]>();
  chapters.forEach(([cname, a], i) => {
    const bi = owner[i];
    if (bi === undefined) return;
    const kind = ({ title: 'title', banner: 'chapter' } as Record<string, string>)[beats[bi].card];
    if (kind && firstOfScene.has(a)) expected.set(firstOfScene.get(a)!, [kind, cname]);
  });
  if (beats[beats.length - 1].card === 'end' && shots.length) expected.set(shots.length - 1, ['end', 'the last shot']);
  const byIndex = <T,>(map: Map<number, T>): Array<[number, T]> => [...map.entries()].sort((x, y) => x[0] - y[0]);
  for (const [idx, [kind, where]] of byIndex(expected)) {
    const got = cards.get(idx);
    const s = shots[idx];
    if (!got || got[0] !== kind) {
      const what = ({ title: 'the title card', chapter: 'a chapter banner', end: 'the end card' } as Record<string, string>)[kind];
      E.push(`5_Shots.md ${s.label}: ${what} is expected here (${where}); add a 'CARD: ${kind}' line to its description`);
    }
  }
  for (const [idx, [kind, text]] of byIndex(cards)) {
    const s = shots[idx];
    const fl = s.fields;
    const lab = `5_Shots.md ${s.label}`;
    if (!expected.has(idx)) E.push(`${lab}: a '${kind}' card is not expected at this place in structure '${name}'`);
    if (idx === 0) E.push(`${lab}: the film must open on the hook, not on a card`);
    const narrOn = get(brief, 'cardNarration').trim().toLowerCase().startsWith('on');
    const spoken = get(fl, 'voiceoverText').trim();
    if (kind === 'end') {
      if (spoken) E.push(`${lab}: the end card is silent; leave voiceoverText empty`);
    } else if (!narrOn) {
      if (spoken) E.push(`${lab}: a card has no narration; leave voiceoverText empty (or set cardNarration: on in the brief)`);
    } else if (!spoken) {
      E.push(`${lab}: cardNarration is on, so this ${kind} card needs a spoken line: the title, then a short preview`);
    } else {
      if (!get(fl, 'voiceCharacterName') || get(fl, 'speakerType').trim().toLowerCase() !== 'narrator') {
        E.push(`${lab}: a spoken card needs voiceCharacterName (the narrator) and speakerType: narrator`);
      }
      const norm = (t: string): string[] => t.toLowerCase().replace(/[:,;.\-—–]/g, ' ').replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean);
      const nt = norm(text);
      const ns = norm(spoken);
      if (text && ns.slice(0, nt.length).join(' ') !== nt.join(' ')) {
        W.push(`${lab}: the spoken line should start with the card's title (${text}), written without the colon`);
      }
      if (ns.length > nt.length + 1 && !s.sources.length) {
        W.push(`${lab}: the preview line after the title may state a fact; list its sources under 'Sources cited by this shot' (a line 'No factual claim' if it states none)`);
      }
      if (pyRe('^\\s*chapter\\s+(\\d+|[a-z]+)\\b', 'i').test(spoken)) {
        W.push(`${lab}: say the title only, not 'Chapter N'; the number is not printed on the card`);
      }
    }
    if (get(fl, 'characters') || get(fl, 'products')) E.push(`${lab}: a card has no characters or products`);
    const d = shotSeconds(s, 0);
    const key = ({ title: 'titleCardSeconds', chapter: 'bannerSeconds', end: 'endCardSeconds' } as Record<string, string>)[kind];
    let setv = 0;
    const parsed = pyFloat(get(brief, key) || '0');
    if (parsed === null) E.push(`1_Brief.md: ${key} must be a number of seconds`); else setv = parsed;
    if (!d) E.push(`${lab}: give the card's seconds on the first description line ('| 8s |')`);
    else if (setv) {
      if (d !== setv) E.push(`${lab}: the ${kind} card is ${fmtG(d)}s but the brief sets ${key}: ${fmtG(setv)}`);
    } else if (sps && d !== sps && d !== 2 * sps) {
      E.push(`${lab}: the ${kind} card is ${fmtG(d)}s; a card is one shot (${fmtG(sps)}s) or two (${fmtG(2 * sps)}s) unless the brief sets ${key}`);
    }
    if (kind === 'end' && d && !(d >= 5 && d <= 20)) E.push(`${lab}: the end card is ${fmtG(d)}s; it must be 5 to 20 seconds`);
    const pr = get(fl, 'prompt');
    if (kind === 'end') {
      if (text || pr.includes('"')) E.push(`${lab}: the end card has no text; remove the quoted words`);
    } else if (!text) {
      E.push(`${lab}: write the card's text on the CARD line, in double quotes`);
    } else if (pyRe('drawn:\\s*app', 'i').test(get(fl, 'description'))) {
      if (pr.toLowerCase().includes(text.toLowerCase())) E.push(`${lab}: this card is 'drawn: app', so its words stay on the CARD line only; remove "${text}" from the prompt and ask for a plain scene`);
    } else if (!pr.includes(`"${text}"`)) {
      E.push(`${lab}: prompt must contain the card text exactly as on the CARD line: "${text}"`);
    } else if (words(text).length > 6) {
      W.push(`${lab}: card text is ${words(text).length} words; six or fewer is drawn more reliably`);
    }
  }
  // share of running time per beat
  const secs: number[] = beats.map(() => 0);
  const sceneOwner = new Map<number, number>();
  chapters.forEach(([, a, b], i) => { for (let n = a; n <= b; n += 1) sceneOwner.set(n, owner[i]); });
  for (const s of shots) if (sceneOwner.has(s.scene)) secs[sceneOwner.get(s.scene)!] += shotSeconds(s, sps);
  const total = secs.reduce((sum, x) => sum + x, 0);
  // A beat may be one shot over or under its share: on a short film one shot is a large part of the whole.
  const tol = 2 + (shots.length ? 100.0 / shots.length : 0);
  // YouTube chapters must be 10 s or longer, so with shots under 10 s every beat (one chapter each) needs two shots.
  const spsN = shots.length ? shotSeconds(shots[0], sps) : 0;
  if (shots.length && spsN > 0 && spsN < 10 && shots.length < 2 * nb && get(brief, 'extras').toLowerCase().includes('youtube')) {
    W.push(`1_Brief.md: lengthSeconds gives ${shots.length} shots, but structure '${name}' has ${nb} beats and each beat is one chapter; YouTube needs every chapter to be at least 10 seconds, so plan at least ${2 * nb} shots (${Math.trunc(2 * nb * spsN)} seconds)`);
  }
  if (total) {
    beats.forEach((b, i) => {
      const pct = (100 * secs[i]) / total;
      if (pct < b.lo - tol || pct > b.hi + tol) W.push(`structure '${name}': beat '${b.name}' takes ${fmtFixed0(pct)}% of the running time; the structure asks for ${fmtG(b.lo)}–${fmtG(b.hi)}%`);
    });
  }
};
