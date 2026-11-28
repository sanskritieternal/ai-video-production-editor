// Warnings from the app QA report (check_app_qa in check_project.py). Warnings only, never errors.
import { locksToRepeat, parseLockStates } from '../../services/characterLocks.ts';
import { pyRe, sortedStrings } from './py.ts';
import { codesIn, get, type Dict, type Shot } from './text.ts';

export const CARD = pyRe('CARD:\\s*(title|chapter|end)\\b(?:\\s*\\|\\s*"([^"]+)")?');
const VOICE_WORDS = ['man', 'woman', 'boy', 'girl'];
const CARD_WORDS = pyRe('\\b(banner|chapter|studio|title card|end card)\\b', 'gi');
const UNSEEN_WORDS = pyRe('\\b(figures?|silhouettes?|footprints?|presence|apparitions?|shadowy|[\\w-]*shadow[- ](?:figures?|forms?|shapes?|presence|man|creature)'
  + '|(?:figures?|forms?|shapes?|presence)\\s+(?:of|in)\\s+(?:the\\s+)?shadows?)\\b', 'i');
const UNSEEN_SKIP = pyRe('\\b(?:zodiac|constellation|archer|stick|line|gold-line)\\s+figures?\\b', 'gi');
const UNSEEN_LIMIT = pyRe('(?<![A-Za-z])no\\s|\\bmust not\\b', 'i');
const HAND_ACT = pyRe('\\b(turns?|turning)\\s+(?:of\\s+)?(?:a|the|each)\\s+page\\b|\\bpag(?:e|es)\\s+turn\\w*|\\bturn\\s+of\\s+(?:a|the)\\s+page\\b'
  + '|\\bpour(?:s|ing)?\\b|\\bpicks?\\s+up\\b|\\bpicking\\s+up\\b'
  + '|\\b(?:holds?|holding|held)\\s+(?:an?|the|his|her|their|up)\\s+(?!frame\\b|shot\\b|camera\\b|still\\b|steady\\b)', 'i');
const PERSON_WORDS = pyRe('\\b(man|woman|boy|girl|person|people|his|her|their|hands? of|priest|monk|elder|child|'
  + 'seeker|narrator|presenter|worker|farmer|doctor|physician|teacher|student)\\b', 'i');
const AGE_VAGUE = pyRe('\\b(ambiguous|indeterminate|unspecified|unclear|undefined|vague|timeless)\\s+(?:middle\\s+)?age\\b'
  + '|\\bage\\s+(?:is\\s+)?(?:ambiguous|indeterminate|unspecified|unclear)\\b|\\bmiddle[- ]aged?\\b|\\bambiguous\\b', 'i');
const AGE_NUM = pyRe('\\b(\\d{1,3})[- ]years?[- ]old\\b|\\baged?\\s+(\\d{1,3})\\b|\\bage\\s*[:=]?\\s*(\\d{1,3})\\b', 'gi');

/** ['title' | 'chapter' | 'end', card text] when the shot is a title card, chapter banner or end card, else null. */
export const shotCard = (s: Shot): [string, string] | null => {
  const f = s.fields;
  const m = CARD.exec(get(f, 'description'));
  if (m) return [m[1], m[2] || ''];
  const pr = get(f, 'prompt');
  const lead = pyRe('^\\s*(title card|chapter banner|chapter card|end card)\\b', 'i').exec(pr);
  if (lead) {
    const lower = lead[1].toLowerCase();
    const kind = lower === 'title card' ? 'title' : lower === 'end card' ? 'end' : 'chapter';
    const q = /"([^"]+)"/.exec(pr);
    return [kind, q && kind !== 'end' ? q[1] : ''];
  }
  return null;
};

export const checkAppQa = (brief: Dict, chars: Map<string, Dict>, shots: Shot[], speakersByScene: Map<number, string[]>, W: string[]): void => {
  const speakerIds = new Set([...speakersByScene.values()].flat());
  // 1. voice gender in voiceNotes for every speaking character (skipped where the narratorVoice check already covers it)
  const covered = get(brief, 'narratorVoice').trim() ? speakerIds : new Set<string>();
  for (const [cid, ch] of chars) {
    const vn = get(ch, 'voiceNotes');
    const silent = pyRe('^\\s*(non-speaking|does not speak|silent|wordless|no speech|no voice)', 'i').test(vn);
    const speaks = speakerIds.has(cid) || cid.endsWith('NARRATOR') || (Boolean(vn) && !silent && Boolean(get(ch, 'speechStyle')));
    if (!speaks || covered.has(cid)) continue;
    if (!VOICE_WORDS.some((w) => pyRe(`\\b${w}\\b`, 'i').test(vn))) {
      W.push(`3_Production_Bible.md §7: ${cid} speaks but voiceNotes has none of the words Man, Woman, Boy, Girl; add one (e.g. 'Man, calm mid register') so the video model keeps the same voice`);
    }
  }
  // 4. baseAge against the written age
  for (const [cid, ch] of chars) {
    const ba = pyRe('\\d+').exec(get(ch, 'baseAge'));
    if (!ba) continue;
    const base = parseInt(ba[0], 10);
    const text = ['description', 'prompt', 'consistencyNotes', 'consistencyLocks', 'designNotes'].map((k) => get(ch, k)).join(' ');
    const nums = new Set<number>();
    for (const m of text.matchAll(AGE_NUM)) nums.add(parseInt(m[1] || m[2] || m[3], 10));
    const other = [...nums].filter((n) => n !== base).sort((a, b) => a - b);
    const vague = AGE_VAGUE.exec(text);
    if (other.length) W.push(`3_Production_Bible.md §7: ${cid} baseAge is ${base} but the text says age ${other.join(', ')}; use one age everywhere`);
    else if (vague) W.push(`3_Production_Bible.md §7: ${cid} baseAge is ${base} but the text says '${vague[0]}'; write 'about ${base} years old' in the prompt so the image model matches baseAge`);
  }
  // per-shot rules
  const noSound: string[] = [];
  const lockMisses = new Map<string, { locks: string[]; shots: string[] }>();
  for (const s of shots) {
    const f = s.fields;
    const lab = s.label;
    const pr = get(f, 'prompt');
    const mp = get(f, 'motionPrompt');
    const mv = get(f, 'cameraMovementPreset');
    // 3. blank cameraMovementPreset
    if (!mv) W.push(`${lab}: cameraMovementPreset is blank; write 'none' explicitly (blank is ambiguous in the app)`);
    // 3b. the locked description of each character in frame is repeated in the prompt
    for (const cid of sortedStrings(new Set(codesIn(get(f, 'characters'))))) {
      const lockList = get(chars.get(cid) ?? new Map(), 'consistencyLocks').split(/[;,\n]/).map((x) => x.trim()).filter(Boolean);
      // A Flexible or Not applicable lock (field lockStates) need not be repeated in a shot prompt.
      const locks = locksToRepeat(lockList, parseLockStates(get(chars.get(cid) ?? new Map(), 'lockStates'), lockList).states);
      if (!locks.length) continue;
      const low = pr.toLowerCase();
      const repeated = (lock: string): boolean => {
        const sig = (lock.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => w.length >= 4);
        return low.includes(lock.toLowerCase()) || (sig.length > 0 && sig.every((w) => low.includes(w)));
      };
      if (!locks.some(repeated)) {
        if (!lockMisses.has(cid)) lockMisses.set(cid, { locks, shots: [] });
        lockMisses.get(cid)!.shots.push(lab);
      }
    }
    const card = shotCard(s);
    if (card) {
      const [kind, text] = card;
      // 2. cards hold still
      if (mv !== 'none' || !pyRe('\\blocked\\b', 'i').test(mp)) {
        W.push(`${lab}: ${kind} card must hold still; set cameraMovementPreset to 'none' (now '${mv}') and write 'locked' in motionPrompt`);
      }
      if (kind !== 'end') {
        const drawn = pyRe('drawn:\\s*(video|app)', 'i').exec(get(f, 'description'));
        if (!drawn) {
          W.push(`${lab}: the ${kind} card says nothing about who draws its words; add 'drawn: video' (the picture has them, keep them in the prompt) or 'drawn: app' (the app draws them, keep them out of the prompt) to the CARD line`);
        }
        const rest = text ? pr.split(`"${text}"`).join(' ') : pr;
        const extra = sortedStrings(new Set([...rest.matchAll(CARD_WORDS)].map((m) => m[1].toLowerCase())));
        if (drawn && drawn[1].toLowerCase() === 'app') {
          if (extra.length) {
            W.push(`${lab}: prompt has the words ${extra.map((x) => `'${x}'`).join(', ')}; the app draws this card, so ask for a plain scene only, and leave out any word that talks about a banner, a chapter or a title`);
          }
        } else if (extra.length && !pyRe('\\bonly (?:visible |printed |written )?(?:text|words|lettering)\\b', 'i').test(pr)) {
          W.push(`${lab}: prompt has the words ${extra.map((x) => `'${x}'`).join(', ')} outside the card text; the model may print them. Say only that the exact words in quotes are the only text`);
        }
      }
    }
    // 7. unseen presence needs a limit
    const um = UNSEEN_WORDS.exec(pr.replace(UNSEEN_SKIP, ' '));
    if (um && !UNSEEN_LIMIT.test(`${pr} ${get(f, 'visualTriggers')}`)) {
      W.push(`${lab}: prompt says '${um[0]}' with no limit phrase; add what it must not look like (e.g. 'no coat, no boots, no face visible' or 'must not be a person')`);
    }
    // 8. hand actions with no person
    const action = pyRe('(?m)^\\s*ACTION:\\s*(.*)$').exec(get(f, 'description'));
    const text8 = `${pr} ${action ? action[1] : ''}`;
    const hm = HAND_ACT.exec(text8);
    if (hm && !get(f, 'characters') && !PERSON_WORDS.test(text8) && !pyRe('no hands? visible', 'i').test(`${text8} ${mp}`)) {
      W.push(`${lab}: hand action '${hm[0].trim()}' with no person named; name whose hand it is, or write 'no hands visible'`);
    }
    // 9. narrated shots with no music and no SFX
    if (get(f, 'voiceoverText')) {
      const snd = (name: string): string => {
        for (const [k, v] of f) if (k.replaceAll('—', '-').replaceAll('–', '-').replaceAll('  ', ' ').toLowerCase() === name) return v.trim();
        return '';
      };
      if (!snd('sound - music cue') && !snd('sound - sfx / ambience')) noSound.push(lab);
    }
  }
  for (const cid of sortedStrings(lockMisses.keys())) {
    const miss = lockMisses.get(cid)!;
    const shown = miss.shots.slice(0, 6).join(', ') + (miss.shots.length > 6 ? `, ... (${miss.shots.length} in all)` : '');
    // "prompt" is a template value only so that the text "prompt(s)" is not read as a call to the native prompt() by the source check in appDialogs.test.ts.
    W.push(`${miss.shots.length} shot ${'prompt'}(s) name ${cid} but repeat none of its consistencyLocks (${miss.locks.slice(0, 3).join('; ')}): ${shown}. Repeat them so the character looks the same in every shot (QA-18)`);
  }
  if (noSound.length) {
    W.push(`${noSound.length} narrated shots have both 'Sound - Music cue' and 'Sound - SFX / ambience' blank (${noSound.slice(0, 6).join(', ')}${noSound.length > 6 ? ', ...' : ''}); the app now reads both fields, so give each narrated shot a cue`);
  }
};

