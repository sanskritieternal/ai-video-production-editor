// Generator for the Guide's Reference pages and the generated blocks in four guide documents.
// Ported from the Production Bible kit (build_docs.mjs); the parsing rules are unchanged. Differences from the kit:
//  - it writes nothing itself: generate() returns every output file in memory, and sync.mjs decides what to write;
//  - no date or commit is put into a generated file, so two runs on the same source give identical files;
//  - the four guide documents are edited in place inside their BEGIN/END GENERATED markers (line endings kept);
//  - every Reference page starts with a Guide marker so the Guide can list it.
// See docs/GUIDE_SYNC.md.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const GEN_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REFERENCE_DIR = 'docs/reference';
export const SNAPSHOT_FILE = REFERENCE_DIR + '/field_snapshot.json';
export const REPORT_FILE = REFERENCE_DIR + '/SYNC_REPORT.md';
const CLOSE = { '{': '}', '[': ']', '(': ')' };
const OPENERS = new Set(['{', '[', '(']);
const CLOSERS = new Set(['}', ']', ')']);

// ---------------------------------------------------------------------------------------------------------------
// Scanning helpers
// ---------------------------------------------------------------------------------------------------------------

function skipToken(s, i) {
  if (s.startsWith('//', i)) {
    const j = s.indexOf('\n', i);
    return j < 0 ? s.length : j;
  }
  if (s.startsWith('/*', i)) {
    const j = s.indexOf('*/', i + 2);
    return j < 0 ? s.length : j + 2;
  }
  const c = s[i];
  if (c === "'" || c === '"' || c === '`') {
    let j = i + 1;
    while (j < s.length) {
      if (s[j] === '\\') j += 2;
      else if (s[j] === c) return j + 1;
      else j += 1;
    }
    return s.length;
  }
  return null;
}

function matchClose(s, i) {
  const stack = [CLOSE[s[i]]];
  let j = i + 1;
  while (j < s.length) {
    const nxt = skipToken(s, j);
    if (nxt !== null) {
      j = nxt;
      continue;
    }
    const ch = s[j];
    if (CLOSE[ch] !== undefined) {
      stack.push(CLOSE[ch]);
    } else if (CLOSERS.has(ch)) {
      if (stack.pop() !== ch) throw new Error('mismatched bracket at ' + j);
      if (stack.length === 0) return j;
    }
    j += 1;
  }
  throw new Error('unclosed bracket at ' + i);
}

function splitTop(s, delim) {
  const out = [];
  let depth = 0, start = 0, j = 0;
  while (j < s.length) {
    const nxt = skipToken(s, j);
    if (nxt !== null) {
      j = nxt;
      continue;
    }
    const ch = s[j];
    if (OPENERS.has(ch)) depth += 1;
    else if (CLOSERS.has(ch)) depth -= 1;
    else if (ch === delim && depth === 0) {
      out.push(s.slice(start, j));
      start = j + 1;
    }
    j += 1;
  }
  out.push(s.slice(start));
  return out.map((p) => p.trim()).filter((p) => p.trim() !== '');
}

function stripComments(s) {
  const out = [];
  let j = 0;
  while (j < s.length) {
    const nxt = skipToken(s, j);
    if (nxt === null) {
      out.push(s[j]);
      j += 1;
      continue;
    }
    const chunk = s.slice(j, nxt);
    if (chunk.startsWith('//') || chunk.startsWith('/*')) {
      out.push(Array.from(chunk, (c) => (c === '\n' ? '\n' : ' ')).join(''));
    } else {
      out.push(chunk);
    }
    j = nxt;
  }
  return out.join('');
}

function unquote(tok) {
  const inner = tok.slice(1, -1);
  return inner.replace(/\\(.)/g, (m, c) => ({ n: '\n', t: '\t' }[c] ?? c));
}

function ws(s) {
  return s.replace(/\s+/g, ' ').trim();
}

function isQuoted(tok) {
  return tok.length >= 2 && "'\"`".includes(tok[0]) && tok[tok.length - 1] === tok[0];
}

function parseValue(tok) {
  tok = tok.trim();
  if (isQuoted(tok)) return unquote(tok);
  if (tok.startsWith('[') && tok.endsWith(']')) {
    return splitTop(tok.slice(1, -1), ',').map((x) => {
      if (x.startsWith('...')) return { spread: x.slice(3).trim() };
      return parseValue(x);
    });
  }
  if (tok.startsWith('{')) return parseObject(tok);
  if (tok === 'true' || tok === 'false') return tok === 'true';
  if (/^-?\d+$/.test(tok)) return parseInt(tok, 10);
  return ws(tok);
}

function parseObject(tok) {
  const result = {};
  for (const member of splitTop(tok.slice(1, -1), ',')) {
    if (member.startsWith('...')) {
      (result._spreads ??= []).push(member.slice(3).trim());
      continue;
    }
    const m = /^(\w+|'[^']*'|"[^"]*")\s*:\s*([\s\S]*)$/.exec(member);
    if (!m) continue;
    const key = isQuoted(m[1]) ? unquote(m[1]) : m[1];
    const value = m[2].trim();
    if (value.startsWith('{')) result[key] = { raw: ws(value) };
    else result[key] = parseValue(value);
  }
  return result;
}

// ---------------------------------------------------------------------------------------------------------------
// Extractors
// ---------------------------------------------------------------------------------------------------------------

const ARRAY_EXPORT = /export const (\w+)\s*(?::[^=\n]*)?=\s*\[/g;
const TYPE_EXPORT = /export (type|interface) (\w+)\b/g;

function extractArrays(text) {
  const raw = {};
  for (const m of text.matchAll(ARRAY_EXPORT)) {
    const openIdx = m.index + m[0].length - 1;
    const close = matchClose(text, openIdx);
    const items = [];
    for (const item of splitTop(text.slice(openIdx + 1, close), ',')) {
      if (item.startsWith('{')) items.push(parseObject(item));
      else if (item.startsWith('...')) items.push({ spread: item.slice(3).trim() });
      else items.push(parseValue(item));
    }
    raw[m[1]] = items;
  }
  const resolve = (name, seen) => {
    const out = [];
    for (const item of raw[name] ?? []) {
      const isSpread = item && typeof item === 'object' && !Array.isArray(item) && 'spread' in item && Object.keys(item).length === 1;
      if (isSpread) {
        if (item.spread in raw && !seen.has(item.spread)) {
          out.push(...resolve(item.spread, new Set([...seen, item.spread])));
        } else {
          out.push(item);
        }
      } else {
        out.push(item);
      }
    }
    return out;
  };
  const result = {};
  for (const name of Object.keys(raw)) result[name] = resolve(name, new Set([name]));
  return result;
}

function cleanDoc(text) {
  let t = text.trim().replace(/^\/\*\*?|\*\/$/g, '');
  t = t.replace(/^\s*\/\//gm, '');
  t = t.replace(/^\s*\*\s?/gm, '');
  return ws(t);
}

function parseMembers(body) {
  const members = [];
  let buf = '', pending = '', depth = 0, j = 0;
  while (j < body.length) {
    if (body.startsWith('/*', j) || body.startsWith('//', j)) {
      const end = skipToken(body, j);
      const text = body.slice(j, end);
      if (text.startsWith('/*')) pending = cleanDoc(text);
      else if (text.startsWith('//')) pending = (pending + ' ' + cleanDoc(text)).trim();
      j = end;
      continue;
    }
    const nxt = skipToken(body, j);
    if (nxt !== null) {
      buf += body.slice(j, nxt);
      j = nxt;
      continue;
    }
    const ch = body[j];
    if (OPENERS.has(ch)) depth += 1;
    else if (CLOSERS.has(ch)) depth -= 1;
    if (ch === ';' && depth === 0) {
      const text = ws(buf);
      if (text) members.push([pending, text]);
      buf = '';
      pending = '';
    } else {
      buf += ch;
    }
    j += 1;
  }
  const tail = ws(buf);
  if (tail) members.push([pending, tail]);
  return members;
}

function leadingDoc(text, pos) {
  const before = text.slice(0, pos).trimEnd();
  if (before.endsWith('*/')) {
    const start = before.lastIndexOf('/**');
    if (start >= 0) return cleanDoc(before.slice(start));
  }
  const lines = before.split('\n');
  if (lines.length && lines[lines.length - 1].trim().startsWith('//')) {
    return cleanDoc(lines[lines.length - 1]);
  }
  return '';
}

function extractTypes(text) {
  const out = {};
  for (const m of text.matchAll(TYPE_EXPORT)) {
    const kind = m[1], name = m[2];
    let j = m.index + m[0].length;
    while (j < text.length && (text[j] === ' ' || text[j] === '\t')) j += 1;
    if (j < text.length && text[j] === '<') {
      let depth = 0;
      while (j < text.length) {
        if (text[j] === '<') depth += 1;
        else if (text[j] === '>') {
          depth -= 1;
          if (depth === 0) {
            j += 1;
            break;
          }
        }
        j += 1;
      }
    }
    if (kind === 'interface') j = text.indexOf('{', j);
    else j = text.indexOf('=', j) + 1;
    while (j < text.length && ' \t\n'.includes(text[j])) j += 1;
    const doc = leadingDoc(text, m.index);
    if (text[j] === '{') {
      const bodyEnd = matchClose(text, j);
      const fields = [];
      for (const [mdoc, mtext] of parseMembers(text.slice(j + 1, bodyEnd))) {
        const mm = /^(\w+)\s*(\?)?\s*:\s*([\s\S]*)$/.exec(mtext);
        if (mm) fields.push({ name: mm[1], optional: Boolean(mm[2]), type: ws(mm[3]), doc: mdoc });
      }
      out[name] = { kind: 'object', doc, fields };
    } else {
      let end = j, depth = 0;
      while (end < text.length) {
        const nxt = skipToken(text, end);
        if (nxt !== null) {
          end = nxt;
          continue;
        }
        if (OPENERS.has(text[end])) depth += 1;
        else if (CLOSERS.has(text[end])) depth -= 1;
        else if (text[end] === ';' && depth === 0) break;
        end += 1;
      }
      const value = ws(text.slice(j, end));
      const parts = value.includes('|') ? splitTop(value, '|').map((p) => p.trim()) : [value];
      if (parts.length && parts.every(isQuoted)) {
        out[name] = { kind: 'enum', doc, values: parts.map(unquote) };
      } else {
        out[name] = { kind: 'alias', doc, value };
      }
    }
  }
  return out;
}

function extractDnaSets(coreText) {
  const sets = {};
  const m = /export const DNA\b[^=]*=\s*\{/.exec(coreText);
  if (m) {
    const open = m.index + m[0].length - 1;
    const body = coreText.slice(open, matchClose(coreText, open) + 1);
    for (const member of splitTop(body.slice(1, -1), ',')) {
      const mm = /^(\w+)\s*:\s*new Set\(\[([\s\S]*)\]\)$/.exec(member);
      if (mm) sets['DNA.' + mm[1]] = [...mm[2].matchAll(/'([^']*)'/g)].map((x) => x[1]);
    }
  }
  for (const mm of coreText.matchAll(/(?:export )?const (\w+)(?::[^=\n]*)?\s*=\s*new Set\(\[([^\]]*)\]\)/g)) {
    if (mm[1] !== 'DNA') sets[mm[1]] = [...mm[2].matchAll(/'([^']*)'/g)].map((x) => x[1]);
  }
  return sets;
}

const TOOL_NAME = /^\s{4}name: '(\w+)'/gm;

function extractTools(text) {
  const starts = [...text.matchAll(TOOL_NAME)];
  const tools = [];
  starts.forEach((m, n) => {
    const end = n + 1 < starts.length ? starts[n + 1].index : text.length;
    const seg = text.slice(m.index, end);
    const desc = /description:\s*'((?:[^'\\]|\\.)*)'/.exec(seg);
    const params = [];
    const pm = /properties:\s*\{/.exec(seg);
    if (pm) {
      const bodyStart = pm.index + pm[0].length - 1;
      const body = seg.slice(bodyStart, matchClose(seg, bodyStart) + 1);
      for (const line of body.split('\n')) {
        const pl = /^\s{8}(\w+):\s*(\w+)\((.*)$/.exec(line);
        if (pl) {
          const first = /^\s*'((?:[^'\\]|\\.)*)'/.exec(pl[3]);
          params.push({ name: pl[1], helper: pl[2], description: first ? unquote("'" + first[1] + "'") : '' });
        }
      }
    }
    const req = /required:\s*\[([^\]]*)\]/.exec(seg);
    tools.push({
      name: m[1],
      description: desc ? unquote("'" + desc[1] + "'") : '',
      params,
      required: req ? [...req[1].matchAll(/'(\w+)'/g)].map((x) => x[1]) : [],
    });
  });
  return tools;
}

function extractSections(coreText) {
  const seen = new Set(), out = [];
  for (const m of coreText.matchAll(/'(\d+\. [^']+)'/g)) {
    if (!seen.has(m[1])) {
      seen.add(m[1]);
      out.push(m[1]);
    }
  }
  return out;
}

const PACKAGE_FILE = /['"`]((?:\d_[A-Za-z_]+|6_[A-Za-z_]+)\.md|Extras\/[A-Za-z0-9_ \-]+\.md)['"`]/g;

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') walk(full, out);
    } else if (/\.tsx?$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function extractPackageFiles(repo) {
  const found = new Map();
  const srcDir = path.join(repo, 'src');
  if (!fs.existsSync(srcDir)) return [];
  const files = walk(srcDir).map((full) => ({ full, rel: path.relative(repo, full).split(path.sep).join('/') }));
  files.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  for (const { full, rel } of files) {
    if (rel.includes('.test.') || rel.includes('/fixtures/')) continue;
    const text = readText(full);
    for (const m of text.matchAll(PACKAGE_FILE)) {
      if (!found.has(m[1])) found.set(m[1], { name: m[1], count: 0, files: [] });
      const entry = found.get(m[1]);
      entry.count += 1;
      if (!entry.files.includes(rel) && entry.files.length < 4) entry.files.push(rel);
    }
  }
  return [...found.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

// ---------------------------------------------------------------------------------------------------------------
// Source files
// ---------------------------------------------------------------------------------------------------------------

const TYPE_FILES = ['src/types.ts', 'src/services/filmLook.ts', 'src/services/shotFilmLook.ts'];
const CATALOG_FILES_EXPLICIT = ['src/services/audioPolicy.ts', 'src/scriptgen/bibleFields.ts',
  'src/scriptgen/shotIds.ts', 'src/knowledge/registry.ts'];
const TOOL_FILE = 'src/services/projectAgentTools.ts';
const CORE_FILE = 'src/scriptgen/checker/core.ts';
const BIBLE_FILE = 'src/scriptgen/bibleFields.ts';

const TYPE_BLOCKS = {
  'shot-fields': ['ShotPrompt'],
  'story-fields': ['StoryBible'],
  'world-fields': ['WorldbuildingState', 'WorldbuildingMapRegion', 'WorldbuildingFaction',
    'WorldbuildingEnvironment', 'WorldbuildingCustomLook'],
  'reference-fields': ['ReferenceItem', 'CharacterOutfit'],
  'dna-fields': ['CreativeDNAProfile'],
  'timeline-fields': ['TimelineClip'],
  'marketing-fields': ['ExtraAsset', 'ExtraAssetsState'],
  'film-look-fields': ['FilmLookSettings', 'FilmLookOverride'],
};

const PRESET_GROUPS = [
  ['Camera (cameraPresetId)', 'src/data/shotPresetIds.ts', 'CAMERA_PRESET_OPTIONS'],
  ['Lens (lensPresetId)', 'src/data/shotPresetIds.ts', 'LENS_PRESET_OPTIONS'],
  ['Shot type (shotTypePresetId)', 'src/data/shotPresetIds.ts', 'SHOT_TYPE_PRESET_OPTIONS'],
  ['Lighting (lightingPresetId)', 'src/data/shotPresetIds.ts', 'LIGHTING_PRESET_OPTIONS'],
  ['Camera movement (cameraMovementPreset)', 'src/data/shotPresetIds.ts', 'CAMERA_MOVEMENT_PRESETS'],
  ['Focus (focusStyle)', 'src/data/cameraFeel.ts', 'FOCUS_OPTIONS'],
  ['Camera stability (cameraStability)', 'src/data/cameraFeel.ts', 'STABILITY_OPTIONS'],
  ['Camera pace (cameraPace)', 'src/data/cameraFeel.ts', 'PACE_OPTIONS'],
  ['Composition (compositionPresetId)', 'src/data/compositionData.ts', 'COMPOSITION_PRESETS'],
  ['Weather (weatherPresetId)', 'src/data/weatherData.ts', 'WEATHER_PRESETS'],
  ['Eyeline (eyelinePresetId)', 'src/data/eyelineData.ts', 'EYELINE_PRESETS'],
  ['Screen side (screenSideId)', 'src/data/eyelineData.ts', 'SCREEN_SIDE_PRESETS'],
  ['Audio policy (audioPolicy)', 'src/services/audioPolicy.ts', 'AUDIO_POLICIES'],
  ['Director personas (directorPersona)', 'src/data/directorPersonaIds.ts', 'DIRECTOR_PERSONA_IDS'],
  ['Production formats (productionFormat)', 'src/data/productionFormats.ts', 'PRODUCTION_FORMATS'],
  ['Cinematic presets', 'src/data/cinematicPresets.ts', 'CINEMATIC_PRESETS'],
  ['Costume library', 'src/data/productionLibraries.ts', 'COSTUME_PRESETS'],
  ['Prop library', 'src/data/productionLibraries.ts', 'PROP_PRESETS'],
  ['Sound library', 'src/data/productionLibraries.ts', 'SOUND_PRESETS'],
  ['Cut moves (transitions)', 'src/data/productionLibraries.ts', 'CUT_MOVES'],
];

const DOC_BLOCKS = {
  'PRODUCTION_BIBLE_FORMAT.md': ['bible-fields', 'shot-fields', 'story-fields', 'world-fields', 'reference-fields',
    'dna-fields', 'film-look-fields', 'timeline-fields', 'marketing-fields',
    'presets', 'enums', 'dna-sets', 'agent-tools', 'package', 'ui-only'],
  'BIBLE_TEMPLATE.md': ['bible-fields', 'story-fields', 'world-fields', 'reference-fields', 'dna-fields',
    'film-look-fields', 'marketing-fields', 'enums', 'package', 'ui-only'],
  'SCENE_TEMPLATE.md': ['shot-fields', 'timeline-fields', 'presets', 'enums', 'dna-sets', 'ui-only'],
  'SCRIPT_FORMAT_RULES.md': ['package', 'sections'],
};

// Read a text file the way Python's read_text does: universal newlines, so CRLF becomes LF.
function readText(file) {
  return fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n');
}

// ---------------------------------------------------------------------------------------------------------------
// Build the data
// ---------------------------------------------------------------------------------------------------------------

function gitInfo(repo) {
  try {
    const commit = execFileSync('git', ['-C', repo, 'rev-parse', '--short', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    const date = execFileSync('git', ['-C', repo, 'log', '-1', '--format=%cd', '--date=short'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    return [commit, date];
  } catch {
    return ['unknown', 'unknown'];
  }
}

const IDENT = /^[A-Z][A-Z0-9_]*$/;

function expandOptions(value, lists, depth = 0) {
  if (depth > 4) return value;
  if (typeof value === 'string' && IDENT.test(value) && Object.prototype.hasOwnProperty.call(lists, value)) {
    return [...lists[value]];
  }
  if (Array.isArray(value)) {
    const out = [];
    for (const x of value) {
      if (x && typeof x === 'object' && !Array.isArray(x) && 'spread' in x && Object.prototype.hasOwnProperty.call(lists, x.spread)) {
        out.push(...expandOptions(x.spread, lists, depth + 1));
      } else if (typeof x === 'string' && IDENT.test(x) && Object.prototype.hasOwnProperty.call(lists, x)) {
        out.push(...expandOptions(x, lists, depth + 1));
      } else {
        out.push(x);
      }
    }
    return out;
  }
  return value;
}

function collect(repo) {
  const warnings = [];
  const data = { catalogs: {}, bible: {}, bible_lists: {}, types: {}, enums: {}, dna: {}, tools: [], sections: [], package_files: [], warnings };

  const read = (rel) => {
    const file = path.join(repo, rel);
    if (!fs.existsSync(file)) {
      warnings.push('missing source file: ' + rel);
      return null;
    }
    return readText(file);
  };

  // Bible fields
  const bibleText = read(BIBLE_FILE);
  if (bibleText) {
    const arrays = extractArrays(stripComments(bibleText));
    for (const [k, v] of Object.entries(arrays)) {
      if (v.length && typeof v[0] === 'object' && !Array.isArray(v[0]) && v[0] !== null && 'key' in v[0]) data.bible[k] = v;
    }
    for (const [k, v] of Object.entries(arrays)) {
      if (v.length && !(typeof v[0] === 'object' && v[0] !== null && !Array.isArray(v[0]))) data.bible_lists[k] = v;
    }
  }

  // Catalogs
  const dataDir = path.join(repo, 'src', 'data');
  let catalogFiles = [];
  if (fs.existsSync(dataDir)) {
    catalogFiles = fs.readdirSync(dataDir)
      .filter((n) => n.endsWith('.ts') && !n.includes('.test.') && !n.includes('.generated.'))
      .map((n) => 'src/data/' + n)
      .sort();
  }
  catalogFiles = catalogFiles.concat(CATALOG_FILES_EXPLICIT);
  for (const rel of catalogFiles) {
    const text = read(rel);
    if (!text) continue;
    let arrays;
    try {
      arrays = extractArrays(stripComments(text));
    } catch (err) {
      warnings.push(`could not read arrays in ${rel}: ${err.message}`);
      continue;
    }
    if (Object.keys(arrays).length) data.catalogs[rel] = arrays;
  }

  // Types and enums
  for (const rel of TYPE_FILES) {
    const text = read(rel);
    if (!text) continue;
    for (const [name, t] of Object.entries(extractTypes(text))) {
      if (t.kind === 'object') data.types[name] = t;
      else data.enums[name] = t;
    }
  }

  // Named option lists: expand them inline so the docs show values, not names.
  const lists = {};
  for (const arrays of [...Object.values(data.catalogs), data.bible_lists]) {
    for (const [name, items] of Object.entries(arrays)) {
      if (items.length && items.every((x) => typeof x === 'string')) lists[name] = items;
    }
  }
  for (const fields of Object.values(data.bible)) {
    for (const f of fields) {
      if ('options' in f) f.options = expandOptions(f.options, lists);
    }
  }

  // Creative DNA and checker sets
  const core = read(CORE_FILE);
  if (core) {
    const stripped = stripComments(core);
    data.dna = extractDnaSets(stripped);
    data.sections = extractSections(core);
  }

  // Agent tools
  const toolsText = read(TOOL_FILE);
  if (toolsText) {
    data.tools = extractTools(toolsText);
    if (!data.tools.length) warnings.push('no agent tools found in ' + TOOL_FILE);
  }

  data.package_files = extractPackageFiles(repo);
  return data;
}

function loadOverlay() {
  const file = path.join(GEN_DIR, 'ui_overlay.json');
  if (!fs.existsSync(file)) return { ui_fields: [], custom_modes: [], not_yet_verified: [] };
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// ---------------------------------------------------------------------------------------------------------------
// Snapshot
// ---------------------------------------------------------------------------------------------------------------

// Canonical JSON with sorted keys and Python's default separators, so both runners hash the same text.
function canon(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canon).join(', ') + ']';
  const keys = Object.keys(v).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ': ' + canon(v[k])).join(', ') + '}';
}

function h(value) {
  return crypto.createHash('sha1').update(canon(value), 'utf8').digest('hex').slice(0, 12);
}

function stableIdent(entry, idx) {
  // A name for a catalog entry that does not move when entries are added: its id, key or name.
  if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
    for (const k of ['id', 'key', 'name']) {
      if (typeof entry[k] === 'string') return entry[k];
    }
  }
  return String(idx);
}

function snapshot(data, overlay) {
  const items = {};
  for (const [arr, fields] of Object.entries(data.bible)) {
    for (const f of fields) items[`bible:${arr}:${f.key}`] = h(f);
  }
  for (const [rel, arrays] of Object.entries(data.catalogs)) {
    for (const [arr, entries] of Object.entries(arrays)) {
      entries.forEach((entry, idx) => {
        const ident = stableIdent(entry, idx);
        items[`catalog:${rel}:${arr}:${ident}`] = h(entry);
      });
    }
  }
  for (const [name, t] of Object.entries(data.types)) {
    for (const f of t.fields) items[`type:${name}.${f.name}`] = h(f);
  }
  for (const [name, e] of Object.entries(data.enums)) items[`enum:${name}`] = h(e);
  for (const [name, values] of Object.entries(data.dna)) items[`set:${name}`] = h(values);
  for (const tool of data.tools) {
    items[`tool:${tool.name}`] = h(tool);
    for (const p of tool.params) items[`tool:${tool.name}.${p.name}`] = h(p);
  }
  for (const pf of data.package_files) items[`package:${pf.name}`] = h(pf.name);
  for (const sec of data.sections) items[`section:${sec}`] = h(sec);
  for (const f of overlay.ui_fields ?? []) {
    items[`ui:${'id' in f ? f.id : (f.field ?? '')}`] = h(f);
  }
  return items;
}

function diffSnapshots(prev, curr) {
  if (prev === null) return null;
  const new_ = Object.keys(curr).filter((k) => !(k in prev)).sort();
  const removed = Object.keys(prev).filter((k) => !(k in curr)).sort();
  const changed = Object.keys(curr).filter((k) => k in prev && prev[k] !== curr[k]).sort();
  return { new: new_, removed, changed };
}

// ---------------------------------------------------------------------------------------------------------------
// Rendering (Markdown)
// ---------------------------------------------------------------------------------------------------------------

function pyJson(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(pyJson).join(', ') + ']';
  return '{' + Object.keys(v).map((k) => JSON.stringify(k) + ': ' + pyJson(v[k])).join(', ') + '}';
}

function cell(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (Array.isArray(v)) {
    const parts = v.map((x) => (x && typeof x === 'object' && !Array.isArray(x) && 'spread' in x ? `(all of ${x.spread})` : cell(x)));
    return parts.filter((p) => p !== '').join(', ');
  }
  if (typeof v === 'object') {
    if ('spread' in v) return `(all of ${v.spread})`;
    if ('raw' in v) return '`' + v.raw + '`';
    return pyJson(v);
  }
  return String(v).replace(/\r/g, '').replace(/\n/g, '<br>').replace(/\|/g, '\\|');
}

function table(headers, rows) {
  const lines = ['| ' + headers.join(' | ') + ' |', '|' + '---|'.repeat(headers.length)];
  for (const row of rows) lines.push('| ' + row.map(cell).join(' | ') + ' |');
  return lines.join('\n');
}

function unionKeys(entries, skip = ['_spreads']) {
  const keys = [];
  for (const e of entries) {
    if (e && typeof e === 'object' && !Array.isArray(e)) {
      for (const k of Object.keys(e)) {
        if (!keys.includes(k) && !skip.includes(k)) keys.push(k);
      }
    }
  }
  return keys;
}

const isDict = (e) => e !== null && typeof e === 'object' && !Array.isArray(e);
const getKey = (e, k) => (isDict(e) ? e[k] : e);

function renderBible(data) {
  const out = [];
  for (const [arr, fields] of Object.entries(data.bible)) {
    out.push('#### `' + arr + '`');
    const rows = fields.map((f) => {
      const opts = f.options;
      return [f.key, f.label, f.kind, f.required ? 'yes' : '', opts !== undefined && opts !== null ? cell(opts) : '', f.help ?? ''];
    });
    out.push(table(['Key', 'Label', 'Kind', 'Required', 'Options', 'What it holds'], rows));
    out.push('');
  }
  return out.join('\n');
}

// Fields the app keeps while it runs (flags, cursors, timestamps, actor ids). Users do not set these, so the guide
// leaves them out; the master file lists them with Kind = internal state. Edit this list if a field is misfiled.
const RUNTIME_PATTERNS = [
  /^is[A-Z]/,
  /^(active|selected|previous|current|next|last|pending)[A-Z]/,
  /(At|By)$/,
  /^(cursor|viewport|playhead|scroll|hover|drag|snap|zoom|undo|redo)/,
  /^(listView|sizeY|shiftX|shiftY)$/,
  /^(temp|tmp)[A-Z]/,
];

function isRuntime(name) {
  return RUNTIME_PATTERNS.some((re) => re.test(name));
}

function renderType(name, t, internal = false) {
  const head = '#### `' + name + '`';
  const body = t.doc ? t.doc + '\n\n' : '';
  if (internal) {
    const rows = t.fields.map((f) => ['`' + f.name + (f.optional ? '?' : '') + '`', f.type, f.doc, isRuntime(f.name) ? 'internal state' : 'field']);
    return head + '\n\n' + body + table(['Field', 'Type', 'What it holds', 'Kind'], rows) + '\n';
  }
  const fields = t.fields.filter((f) => !isRuntime(f.name));
  const rows = fields.map((f) => ['`' + f.name + (f.optional ? '?' : '') + '`', f.type, f.doc]);
  const hidden = t.fields.length - fields.length;
  let note = '';
  if (hidden) {
    note = '\n> ' + hidden + ' internal state ' + (hidden === 1 ? 'field is' : 'fields are') + ' not listed here. See generated/PRODUCTION_BIBLE_MASTER.md, section 2.\n';
  }
  return head + '\n\n' + body + table(['Field', 'Type', 'What it holds'], rows) + '\n' + note;
}

function renderTypes(data, names, internal = false) {
  const out = [];
  for (const name of names) {
    if (name in data.types) out.push(renderType(name, data.types[name], internal));
    else out.push('#### `' + name + '`\n\n> Not found in src/types.ts. Check the name.\n');
  }
  return out.join('\n');
}

function renderPresets(data, groups = null) {
  const out = [];
  for (const [title, rel, arr] of PRESET_GROUPS) {
    if (groups !== null && !groups.includes(title)) continue;
    const entries = (data.catalogs[rel] ?? {})[arr];
    out.push(`#### ${title} — \`${arr}\``);
    if (!entries || !entries.length) {
      out.push('> Not found in `' + rel + '`.\n');
      continue;
    }
    if (arr === 'DIRECTOR_PERSONA_IDS') {
      out.push(entries.map((e) => '`' + e + '`').join(', ') + '\n');
      continue;
    }
    let keys = unionKeys(entries);
    let rows = entries.map((e) => keys.map((k) => getKey(e, k)));
    if (!entries.some(isDict)) {
      rows = entries.map((e) => [e]);
      keys = ['value'];
    }
    out.push(table(keys, rows) + '\n');
    out.push('Source: `' + rel + '`\n');
  }
  return out.join('\n');
}

function renderEnums(data) {
  const names = Object.keys(data.enums).sort();
  const rows = names.map((name) => {
    const e = data.enums[name];
    if (e.kind === 'enum') return [name, e.values.map((v) => '`' + v + '`').join(', '), e.doc ?? ''];
    const v = e.value;
    const chars = Array.from(v);
    const shown = chars.length > 300 ? chars.slice(0, 300).join('') + '…' : v;
    return [name, '`' + shown + '`', e.doc ?? ''];
  });
  return table(['Type', 'Values', 'What it is'], rows);
}

function renderDnaSets(data) {
  const rows = Object.entries(data.dna).map(([name, values]) => [name, values.map((v) => '`' + v + '`').join(', ')]);
  return table(['Set', 'Allowed values'], rows);
}

function renderTools(data) {
  const rows = data.tools.map((t) => {
    const params = t.params.map((p) => {
      const mark = t.required.includes(p.name) ? ' (required)' : '';
      return '`' + p.name + '`' + mark + ': ' + p.description;
    });
    return ['`' + t.name + '`', t.description, params.join('<br>')];
  });
  return table(['Tool', 'What it does', 'Parameters'], rows);
}

function renderPackage(data) {
  const rows = data.package_files.map((f) => ['`' + f.name + '`', f.count, f.files.map((x) => '`' + x + '`').join(', ')]);
  return table(['File', 'Mentions in source', 'Found in'], rows);
}

function renderSections(data) {
  return data.sections.map((s) => '- `' + s + '`').join('\n');
}

function renderUi(overlay) {
  const rows = (overlay.ui_fields ?? []).map((f) => [f.area, f.field, f.kind, f.where, f.options ?? '', f.verified ?? '']);
  return table(['Area', 'Field', 'Kind', 'Where it is in the app', 'Options', 'Checked'], rows);
}

function renderCustom(overlay) {
  const rows = (overlay.custom_modes ?? []).map((f) => [f.area, f.field, f.custom_option, f.holds, f.verified ?? '']);
  return table(['Area', 'Field', 'Custom option', 'What the custom mode holds', 'Checked'], rows);
}

function renderMaster(data, overlay) {
  const out = [guideMarker('Master field reference', 0, 'Every field, option, preset, agent tool and package file, built from the app source.') + '\n'];
  out.push('# Production Bible — Master Field Reference\n');
  out.push('> Generated from the app source by `npm run docs:build`. Do not edit this file. Edit the source, or `scripts/docs-gen/ui_overlay.json` for screen-only items, then run it again.\n');
  const counts = [
    ['Script-package bible fields', Object.values(data.bible).reduce((n, v) => n + v.length, 0)],
    ['Typed record shapes (src/types.ts)', Object.keys(data.types).length],
    ['Enumerations (src/types.ts)', Object.keys(data.enums).length],
    ['Catalogs (presets and libraries)', Object.values(data.catalogs).reduce((n, arrays) => n + Object.values(arrays).reduce((m, v) => m + v.length, 0), 0)],
    ['Agent tools', data.tools.length],
    ['Package files', data.package_files.length],
    ['Screen-only fields (ui_overlay.json)', (overlay.ui_fields ?? []).length],
    ['Custom modes (ui_overlay.json)', (overlay.custom_modes ?? []).length],
  ];
  out.push(table(['Part', 'Count'], counts.map(([a, b]) => [a, b])) + '\n');
  out.push('## Contents\n\n1. Script package bible fields\n2. Record shapes (every field of every type)\n'
    + '3. Enumerations\n4. Presets and libraries (ids, labels, aliases, prompts)\n'
    + '5. Creative DNA sets and checker constants\n6. Agent tools (MCP)\n7. Package files and sections\n'
    + '8. Screen-only fields (checked on screen)\n9. Custom modes\n10. Not yet checked\n');
  out.push('## 1. Script package bible fields\n\nSource: `src/scriptgen/bibleFields.ts`. The keys are the keys of '
    + '`3_Production_Bible.md`.\n');
  out.push(renderBible(data));
  out.push('## 2. Record shapes\n\nEvery exported object type in `src/types.ts`. A field marked `?` is optional.\n');
  out.push(renderTypes(data, Object.keys(data.types), true));
  out.push('## 3. Enumerations\n');
  out.push(renderEnums(data));
  out.push('\n## 4. Presets and libraries\n\nEvery exported list of presets, ids and libraries. Ids are what the '
    + 'app stores; labels are what the editor shows.\n');
  out.push(renderPresets(data));
  out.push('\n### Other catalogs in the source\n');
  const grouped = new Set(PRESET_GROUPS.map((g) => g[2]));
  for (const [rel, arrays] of Object.entries(data.catalogs)) {
    for (const [arr, entries] of Object.entries(arrays)) {
      if (grouped.has(arr) || arr in data.bible) continue;
      const keys = unionKeys(entries);
      out.push('#### `' + arr + '` (' + rel + ')\n');
      if (entries.length && !entries.some(isDict)) {
        out.push(entries.filter((e) => !isDict(e)).map((e) => '`' + e + '`').join(', ') + '\n');
      } else {
        out.push(table(keys, entries.map((e) => keys.map((k) => getKey(e, k)))) + '\n');
      }
    }
  }
  out.push('\n## 5. Creative DNA sets and checker constants\n\nSource: `src/scriptgen/checker/core.ts`.\n');
  out.push(renderDnaSets(data));
  out.push('\n## 6. Agent tools (MCP)\n\nSource: `src/services/projectAgentTools.ts`. Parameters are listed in the '
    + 'order the tool declares them.\n');
  out.push(renderTools(data));
  out.push('\n## 7. Package files and sections\n\nFiles the importer reads, and the numbered sections of '
    + '`3_Production_Bible.md`.\n');
  out.push(renderPackage(data));
  out.push('\n\nSections (checker):\n');
  out.push(renderSections(data));
  out.push('\n\n## 8. Screen-only fields\n\nFields that exist only on screen, not in the source, with where they are '
    + 'and when they were checked.\n');
  out.push(renderUi(overlay));
  out.push('\n\n## 9. Custom modes\n\nWhat each custom or free-text option holds.\n');
  out.push(renderCustom(overlay));
  out.push('\n\n## 10. Not yet checked\n');
  for (const item of overlay.not_yet_verified ?? []) {
    if (item && typeof item === 'object') out.push('- ' + (item.area ?? '') + ': ' + (item.item ?? ''));
    else out.push('- ' + item);
  }
  out.push('');
  if (data.warnings.length) {
    out.push('\n## Warnings from the last run\n');
    out.push(...data.warnings.map((w) => '- ' + w));
  }
  return out.join('\n') + '\n';
}

function renderBlock(name, data, overlay) {
  if (name === 'bible-fields') return renderBible(data);
  if (name in TYPE_BLOCKS) return renderTypes(data, TYPE_BLOCKS[name]);
  if (name === 'presets') return renderPresets(data);
  if (name === 'enums') return renderEnums(data);
  if (name === 'dna-sets') return renderDnaSets(data);
  if (name === 'agent-tools') return renderTools(data);
  if (name === 'package') return renderPackage(data);
  if (name === 'sections') return renderSections(data);
  if (name === 'ui-only') return renderUi(overlay) + '\n\n' + renderCustom(overlay);
  throw new Error('unknown block ' + name);
}

const APPENDIX_TITLE = '## Appendix — generated reference (rebuilt by build_docs)';
const APPENDIX_NOTE = 'This appendix is rebuilt from the app source by the build script. Do not edit between the markers. '
  + 'Every field, option and tool the app reads is listed here; the sections above explain them.';

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function stripEdges(s, ch) {
  let a = 0, b = s.length;
  while (a < b && s[a] === ch) a += 1;
  while (b > a && s[b - 1] === ch) b -= 1;
  return s.slice(a, b);
}

/** Refresh the generated blocks of one document text (LF in, LF out). Text outside the markers is never touched. */
export function refreshDocText(source, blocks, data, overlay) {
  let text = source.replace(/\r\n?/g, '\n');
  if (!text.includes(APPENDIX_TITLE)) {
    text = text.trimEnd() + '\n\n' + APPENDIX_TITLE + '\n\n' + APPENDIX_NOTE + '\n';
  }
  for (const name of blocks) {
    const body = stripEdges(renderBlock(name, data, overlay), '\n');
    const begin = `<!-- BEGIN GENERATED: ${name} -->`;
    const end = `<!-- END GENERATED: ${name} -->`;
    const wrapped = begin + '\n' + body + '\n' + end;
    const pattern = new RegExp(escapeRe(begin) + '[\\s\\S]*?' + escapeRe(end));
    if (pattern.test(text)) {
      text = text.replace(pattern, () => wrapped);
    } else {
      text = text.trimEnd() + `\n\n### ${name}\n\n${wrapped}\n`;
    }
  }
  return text;
}

function renderSync(diff, counts, warnings) {
  const out = ['# Sync report\n', 'What changed in the app source since the previous sync. The time and commit of each sync are in docs/history/index.json.\n'];
  if (diff === null) {
    out.push('This is the first run. The snapshot is saved now; the next run will list what changed after it.\n');
  } else {
    out.push(`| Change | Count |\n|---|---|\n| New | ${diff.new.length} |\n| Removed | ${diff.removed.length} |\n| Changed | ${diff.changed.length} |\n`);
    for (const [label, key] of [['New', 'new'], ['Removed', 'removed'], ['Changed', 'changed']]) {
      if (diff[key].length) {
        out.push(`\n## ${label}\n`);
        out.push(...diff[key].map((k) => '- `' + k + '`'));
      }
    }
  }
  out.push('\n## Counts\n');
  out.push(table(['Item', 'Count'], counts.map(([a, b]) => [a, b])));
  if (warnings.length) {
    out.push('\n## Warnings\n');
    out.push(...warnings.map((w) => '- ' + w));
  }
  return out.join('\n') + '\n';
}

// ---------------------------------------------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------------------------------------------

// ---------------------------------------------------------------------------------------------------------------
// One file per app area (generated/areas/*.md). Each area lists the source files it is built from, and every
// record, list, preset and agent tool those files name. Screen facts come from ui_overlay.json by area name.
// ---------------------------------------------------------------------------------------------------------------

const AREAS = [
  { slug: '01-project-work', title: 'Project work', sources: ['workspaces/project-hub', 'workspaces/ProjectHubWorkspace.tsx', 'workspaces/ScriptWorkspace.tsx'], overlay: ['Project work / Filming', 'Project work / Script', 'Project work / Stepper', 'Project work / World'] },
  { slug: '02-script-generator', title: 'Script Generator', sources: ['workspaces/script-generator', 'scriptgen'], overlay: ['Script Generator', 'Script Generator / Import', 'Script Generator / Bible'] },
  { slug: '03-microdrama', title: 'Microdrama', sources: ['workspaces/MicrodramaWorkspace.tsx'], overlay: ['Microdrama'] },
  { slug: '04-dashboard', title: 'Dashboard', sources: ['workspaces/DashboardWorkspace.tsx'], overlay: ['Dashboard'] },
  { slug: '05-projects', title: 'Projects', sources: ['workspaces/ProjectsTableView.tsx'], overlay: ['Projects'] },
  { slug: '06-distribution', title: 'Distribution', sources: ['workspaces/DistributionWorkspace.tsx'], overlay: ['Distribution'] },
  { slug: '07-moodboard', title: 'Moodboard', sources: ['workspaces/MoodboardWorkspace.tsx'], overlay: ['Moodboard'] },
  { slug: '08-brand-kit', title: 'Brand Kit', sources: ['workspaces/BrandKitWorkspace.tsx'], overlay: ['Brand Kit'] },
  { slug: '09-library', title: 'Library', sources: ['workspaces/AssetLibraryWorkspace.tsx'], overlay: ['Library'] },
  { slug: '10-research', title: 'Research', sources: ['workspaces/NotebookLMWorkspace.tsx', 'scriptgen/research.ts'], overlay: ['Research'] },
  { slug: '11-team', title: 'Team', sources: [], overlay: ['Team'] },
  { slug: '12-plugins', title: 'Plugins', sources: ['workspaces/PluginsWorkspace.tsx'], overlay: ['Plugins'] },
  { slug: '13-create-menu', title: 'Create (menu)', sources: [], overlay: ['Create'] },
  { slug: '14-scriptflow', title: 'Create: ScriptFlow', sources: ['workspaces/ScriptFlowWorkspace.tsx'], overlay: [] },
  { slug: '15-bulk-queue', title: 'Create: Bulk queue', sources: ['workspaces/BulkQueueWorkspace.tsx'], overlay: [] },
  { slug: '16-import', title: 'Create: Import', sources: ['workspaces/ImportWorkspace.tsx'], overlay: [] },
  { slug: '17-design', title: 'Create: Design', sources: ['workspaces/DesignWorkspace.tsx'], overlay: [] },
  { slug: '18-images', title: 'Create: Images', sources: ['workspaces/ImageGenerationWorkspace.tsx'], overlay: [] },
  { slug: '19-video', title: 'Create: Video', sources: ['workspaces/VideoGenerationWorkspace.tsx'], overlay: [] },
  { slug: '20-nodes', title: 'Create: Nodes', sources: ['workspaces/NodeWorkspace.tsx'], overlay: [] },
  { slug: '21-set-design', title: 'Create: Set Design', sources: ['workspaces/SetDesignWorkspace.tsx', 'workspaces/set-pro'], overlay: ['Create / Set Design'] },
  { slug: '22-scene-map', title: 'Create: Scene Map', sources: ['workspaces/SceneMapWorkspace.tsx'], overlay: ['Create / Scene Map'] },
  { slug: '23-world', title: 'Create: World', sources: ['workspaces/WorldGenerationWorkspace.tsx'], overlay: [] },
  { slug: '24-avatar', title: 'Create: Avatar', sources: ['workspaces/AvatarWorkspace.tsx'], overlay: ['Create / Avatar'] },
  { slug: '25-voice', title: 'Create: Voice', sources: ['workspaces/VoiceStudioWorkspace.tsx'], overlay: [] },
  { slug: '26-sound', title: 'Create: Sound', sources: ['workspaces/SoundWorkspace.tsx', 'workspaces/sound-pro'], overlay: ['Create / Sound'] },
  { slug: '27-scene-wall', title: 'Scene Wall', sources: ['workspaces/SceneWallWorkspace.tsx'], overlay: ['Scene Wall'] },
  { slug: '28-edit', title: 'Edit: Timeline', sources: ['workspaces/EditWorkspace.tsx', 'workspaces/edit-pro'], overlay: ['Edit'] },
  { slug: '29-photo', title: 'Edit: Photo', sources: ['workspaces/PhotoWorkspace.tsx', 'workspaces/photo-pro'], overlay: [] },
  { slug: '30-upscale', title: 'Edit: Upscale', sources: ['workspaces/UpscaleWorkspace.tsx', 'workspaces/upscale-pro'], overlay: [] },
  { slug: '31-composite', title: 'Edit: Composite', sources: ['workspaces/CompositingWorkspace.tsx', 'workspaces/fusion-pro', 'workspaces/fusion-shared'], overlay: [] },
  { slug: '32-trim', title: 'Edit: Trim', sources: ['workspaces/TrimWorkspace.tsx'], overlay: [] },
  { slug: '33-color', title: 'Edit: Color', sources: ['workspaces/GradingWorkspace.tsx', 'workspaces/color-pro'], overlay: [] },
  { slug: '34-review', title: 'Review', sources: ['workspaces/ReviewWorkspace.tsx'], overlay: ['Review'] },
  { slug: '35-review-analysis', title: 'Review: Analysis', sources: ['workspaces/AnalysisWorkspace.tsx'], overlay: [] },
  { slug: '36-review-requests', title: 'Review: Requests', sources: ['workspaces/RequestsWorkspace.tsx'], overlay: [] },
  { slug: '37-deliver', title: 'Deliver: Export', sources: ['workspaces/ExportWorkspace.tsx', 'workspaces/export-pro'], overlay: ['Deliver'] },
];

const TOKEN_RE = /[A-Za-z_][A-Za-z0-9_]*/g;

function areaSourceFiles(repo, sources) {
  const files = new Map(), missing = [];
  for (const rel of sources) {
    const p = path.join(repo, 'src', rel);
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
      for (const full of walk(p)) {
        const name = path.basename(full);
        if (!name.includes('.test.')) files.set(path.relative(repo, full).split(path.sep).join('/'), full);
      }
    } else if (fs.existsSync(p) && fs.statSync(p).isFile()) {
      files.set('src/' + rel, p);
    } else {
      missing.push(rel);
    }
  }
  const rels = [...files.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { rels, files: rels.map((r) => files.get(r)), missing };
}

function renderCatalogBlock(arr, rel, entries) {
  const out = ['#### `' + arr + '` (' + rel + ')\n'];
  if (entries.length && !entries.some(isDict)) {
    out.push(entries.filter((e) => !isDict(e)).map((e) => '`' + e + '`').join(', ') + '\n');
  } else {
    const keys = unionKeys(entries);
    out.push(table(keys, entries.map((e) => keys.map((k) => getKey(e, k)))) + '\n');
  }
  return out.join('\n');
}

function renderBibleBlock(arr, fields) {
  const rows = fields.map((f) => [f.key, f.label, f.kind, f.required ? 'yes' : '',
    f.options !== undefined && f.options !== null ? cell(f.options) : '', f.help ?? '']);
  return '#### `' + arr + '`\n\n' + table(['Key', 'Label', 'Kind', 'Required', 'Options', 'What it holds'], rows) + '\n';
}

function renderToolsList(tools) {
  const rows = tools.map((t) => {
    const params = t.params.map((p) => '`' + p.name + '`' + (t.required.includes(p.name) ? ' (required)' : '') + ': ' + p.description);
    return ['`' + t.name + '`', t.description, params.join('<br>')];
  });
  return table(['Tool', 'What it does', 'Parameters'], rows);
}

function renderUiList(items) {
  const rows = items.map((f) => [f.area, f.field, f.kind, f.where, f.options ?? '', f.verified ?? '']);
  return table(['Area', 'Field', 'Kind', 'Where it is in the app', 'Options', 'Checked'], rows);
}

function renderCustomList(items) {
  const rows = items.map((f) => [f.area, f.field, f.custom_option, f.holds, f.verified ?? '']);
  return table(['Area', 'Field', 'Custom option', 'What the custom mode holds', 'Checked'], rows);
}

function buildAreaDoc(area, order, rels, text, data, overlay) {
  const tokens = new Set(text.match(TOKEN_RE) ?? []);
  const names = new Set([...area.overlay, area.title]);
  const types = Object.keys(data.types).filter((n) => tokens.has(n));
  const enums = Object.keys(data.enums).filter((n) => tokens.has(n));
  const bible = Object.keys(data.bible).filter((a) => tokens.has(a));
  const catalogs = [];
  for (const [rel, arrays] of Object.entries(data.catalogs)) {
    for (const [arr, entries] of Object.entries(arrays)) {
      if (tokens.has(arr) && !(arr in data.bible)) catalogs.push([rel, arr, entries]);
    }
  }
  const tools = data.tools.filter((t) => tokens.has(t.name));
  const ui = (overlay.ui_fields ?? []).filter((f) => names.has(f.area));
  const custom = (overlay.custom_modes ?? []).filter((f) => names.has(f.area));
  const notYet = (overlay.not_yet_verified ?? []).filter((x) => x && typeof x === 'object' && !Array.isArray(x) && names.has(x.area)).map((x) => x.item);

  const out = [guideMarker(area.title, order, 'Fields, presets, tools and screen facts for ' + area.title + ', built from the app source.') + '\n',
    '# ' + area.title + '\n',
    '> Generated from the app source by `npm run docs:build`. Do not edit this file. Edit the source or `scripts/docs-gen/ui_overlay.json`, then run it again.\n'];
  out.push('## Source files\n');
  out.push(rels.length ? rels.map((r) => '- `' + r + '`').join('\n') + '\n'
    : 'No source file is linked to this area. Its screen facts come from ui_overlay.json.\n');
  out.push('## Records and fields\n\nRecord types from `src/types.ts` and the service files that this area names. '
    + 'Internal state fields are left out, as in the guide.\n');
  out.push(types.length ? types.map((n) => renderType(n, data.types[n], false)).join('\n') : 'None named by these sources.\n');
  out.push('## Bible lists\n');
  out.push(bible.length ? bible.map((a) => renderBibleBlock(a, data.bible[a])).join('\n') : 'None named by these sources.\n');
  out.push('## Enumerations\n');
  if (enums.length) {
    const rows = enums.map((n) => {
      const e = data.enums[n];
      if (e.kind === 'enum') return [n, e.values.map((v) => '`' + v + '`').join(', '), e.doc ?? ''];
      return [n, '`' + e.value.slice(0, 300) + '`', e.doc ?? ''];
    });
    out.push(table(['Type', 'Values', 'What it is'], rows) + '\n');
  } else {
    out.push('None named by these sources.\n');
  }
  out.push('## Presets and libraries\n');
  out.push(catalogs.length ? catalogs.map(([rel, arr, entries]) => renderCatalogBlock(arr, rel, entries)).join('\n') : 'None named by these sources.\n');
  out.push('## Agent tools\n');
  out.push(tools.length ? renderToolsList(tools) + '\n' : 'None named by these sources.\n');
  out.push('## Screen-only fields (checked on screen)\n');
  out.push(ui.length ? renderUiList(ui) + '\n' : 'None checked yet.\n');
  out.push('## Custom modes\n');
  out.push(custom.length ? renderCustomList(custom) + '\n' : 'None checked yet.\n');
  out.push('## Not yet checked\n');
  out.push(notYet.length ? notYet.map((i) => '- ' + i).join('\n') + '\n' : 'Nothing open for this area.\n');
  return out.join('\n') + '\n';
}

function buildAreas(repo, data, overlay, files) {
  const rows = [], mapped = new Set();
  AREAS.forEach((area, areaIndex) => {
    const { rels, files: sourceFiles, missing } = areaSourceFiles(repo, area.sources);
    rels.forEach((r) => mapped.add(r));
    const text = sourceFiles.map((f) => readText(f)).join('\n');
    files.set(REFERENCE_DIR + '/' + area.slug + '.md', buildAreaDoc(area, areaIndex + 1, rels, text, data, overlay));
    const tokens = new Set(text.match(TOKEN_RE) ?? []);
    const names = new Set([...area.overlay, area.title]);
    rows.push([
      '[' + area.title + '](' + area.slug + '.md)', rels.length, missing.join(', ') || '-',
      Object.keys(data.types).filter((t) => tokens.has(t)).length,
      data.tools.filter((t) => tokens.has(t.name)).length,
      (overlay.ui_fields ?? []).filter((f) => names.has(f.area)).length,
    ]);
  });
  const wsDir = path.join(repo, 'src', 'workspaces');
  const top = fs.existsSync(wsDir)
    ? fs.readdirSync(wsDir).filter((n) => n.endsWith('.tsx')).sort()
    : [];
  const unlinked = top.filter((n) => !mapped.has('src/workspaces/' + n));
  const index = [guideMarker('Reference index', -1, 'All app areas with the number of source files, records and tools found for each.') + '\n', '# Areas index\n',
    '> One file per app area in docs/reference/. Generated by `npm run docs:build`.\n',
    table(['Area', 'Source files', 'Missing sources', 'Record types named', 'Agent tools named', 'Screen fields checked'], rows),
    '\n\n## Workspace screens not linked to an area\n',
    'These screens are not in the area list yet. Add them to AREAS in the script if they need a file.\n'];
  index.push(...(unlinked.length ? unlinked.map((n) => '- `' + n + '`') : ['None.']));
  files.set(REFERENCE_DIR + '/AREAS_INDEX.md', index.join('\n') + '\n');
  return AREAS.length;
}

/** The Guide marker that opens every generated Reference page. Titles and summaries must not contain "|" or ">". */
function guideMarker(title, order, summary) {
  return '<!-- guide: reference | title: ' + title + ' | order: ' + order + ' | summary: ' + summary + ' -->';
}

/** Keep the line endings a file already has (the repo's guide documents use CRLF on Windows). */
export function withEol(text, like) {
  return /\r\n/.test(like) ? text.replace(/\n/g, '\r\n') : text;
}

/**
 * Build every output file in memory. Nothing is written here.
 * @param repo absolute path of the repository
 * @param previous the parsed field_snapshot.json of the last sync, or null on the first run
 * @returns { files: Map<repo-relative path, text>, diff, counts, warnings, snapshot }
 */
export function generate(repo, previous = null) {
  if (!fs.existsSync(path.join(repo, 'src', 'types.ts'))) throw new Error(repo + ' does not look like the app repository (src/types.ts not found)');
  const data = collect(repo);
  const overlay = loadOverlay();
  const curr = snapshot(data, overlay);
  const diff = diffSnapshots(previous, curr);
  const counts = [
    ['Script-package bible fields', Object.values(data.bible).reduce((n, v) => n + v.length, 0)],
    ['Record shapes', Object.keys(data.types).length],
    ['Enumerations', Object.keys(data.enums).length],
    ['Catalog entries', Object.values(data.catalogs).reduce((n, arrays) => n + Object.values(arrays).reduce((m, v) => m + v.length, 0), 0)],
    ['Agent tools', data.tools.length],
    ['Package files', data.package_files.length],
    ['Snapshot items', Object.keys(curr).length],
  ];
  const files = new Map();
  files.set(REFERENCE_DIR + '/PRODUCTION_BIBLE_MASTER.md', renderMaster(data, overlay));
  buildAreas(repo, data, overlay, files);
  const sortedItems = {};
  for (const k of Object.keys(curr).sort()) sortedItems[k] = curr[k];
  files.set(SNAPSHOT_FILE, JSON.stringify({ items: sortedItems }, null, 1) + '\n');
  files.set(REPORT_FILE, renderSync(diff, counts, data.warnings));
  for (const [doc, blocks] of Object.entries(DOC_BLOCKS)) {
    const rel = 'docs/' + doc;
    const file = path.join(repo, rel);
    if (!fs.existsSync(file)) { data.warnings.push('guide document not found: ' + rel); continue; }
    const raw = fs.readFileSync(file, 'utf8');
    files.set(rel, withEol(refreshDocText(raw, blocks, data, overlay), raw));
  }
  return { files, diff, counts, warnings: data.warnings, snapshot: curr };
}

export { skipToken, matchClose, splitTop, stripComments, parseValue, parseObject, extractArrays, extractTypes, extractTools, snapshot, diffSnapshots, gitInfo, canon, h };
