/**
 * Style lock.
 *
 * When the project's look is a non-photographic medium (a painting, an illustration,
 * animation…), a single style sentence is not enough: lens presets, "studio" backdrops,
 * "A photo of" lead-ins and photography-flavoured writing guides all pull human subjects
 * back toward a photo. `resolveStyleLock` decides whether the project is in such a medium;
 * the prompt adapter and the prompt writers then keep photography wording out and state
 * the medium at both ends of the prompt.
 *
 * The same module turns the World → Look choices (style presets and art direction notes)
 * into prompt text and a list of things that must never appear.
 */

export type StyleLock = {
  /** The clause that names the medium, e.g. "Classical Indian miniature painting". */
  medium: string;
};

// Only words that name a medium on their own. Words that also describe real things are left out or
// qualified ("drawing room", "charcoal suit", "an animated crowd", "stained glass windows").
const NON_PHOTO_MEDIUM = /\b(paint(?:ings?|erly)|(?:hand|digitally)[- ]painted|brush ?strokes?|brushwork|textured canvas|illustrat(?:ions?|ed)|water-?colou?r|gouache|ink (?:wash|drawing|illustration|sketch)|pen and ink|sketch(?:ed|es)?|hand[- ]drawn|(?:line|pencil|charcoal|chalk) (?:drawing|sketch)|pencil|crayon|anime|manga|cartoon|toon|cel[- ]shad(?:ed|ing)|animation|2d|comic[- ](?:book|strip|art|style)|comics|graphic novel|pixel art|8-?bit|woodcut|woodblock|linocut|engraving|etching|lithograph|line ?art|line ?work|vector (?:art|illustration|graphic)|flat design|picture book|ukiyo-e|madhubani|pattachitra|warli|kalamkari|pichwai|gond art|art nouveau|pop art|concept art|pixar|ghibli)\b/i;

const PHOTO_MEDIUM = /\b(photo-?real\w*|photograph\w*|photo|hyper-?real\w*|live[- ]action)\b/i;
/** Wording that only fits something filmed or photographed; settles "no lock" unless the same clause names a medium. */
const PHOTO_CUE = /\b(documentary|film grain|(?:16|35|70) ?mm|footage|dslr|lens|bokeh|anamorphic|realis(?:m|tic)|real[- ](?:life|world)|kodak|fuji|portra|imax|polaroid|vhs|cctv|newsreel|macro (?:imagery|shots?))\b/i;
/** Hand-made physical looks that are photographed for real: lenses and "studio" suit them, so no lock. */
const PHOTOGRAPHED_CRAFT = /\b(claymation|stop[- ]motion|paper ?craft|paper ?cut(?:out)?s?|origami|diorama)\b/i;
/** A style names its medium up front; a medium word far down the list is usually a detail ("animated diagrams"). */
const LEADING_CLAUSES = 3;
const NEGATED_PHOTO = /\b(?:not|no|non|never|without|avoid)[- ]+(?:an? |any )?(?:photo-?real\w*|photograph\w*|photo|hyper-?real\w*|live[- ]action)\b/gi;

const TRAILING_FILLER = /\s+(?:look|style|styled|aesthetic|feel|throughout|everywhere)$/i;
const DANGLING_WORD = /\s+(?:with|of|in|on|at|a|an|the|and|showing|featuring)$/i;

const tidyMedium = (clause: string): string => {
  let text = clause.trim().replace(/[.!?]+$/, '').replace(/^(?:an?|the)\s+/i, '');
  for (let i = 0; i < 3 && TRAILING_FILLER.test(text); i += 1) text = text.replace(TRAILING_FILLER, '');
  const words = text.split(/\s+/);
  if (words.length <= 8) return text;
  // A long clause: keep a few words either side of the medium, not the scene it goes on to describe.
  const match = NON_PHOTO_MEDIUM.exec(text);
  if (!match) return words.slice(0, 8).join(' ');
  const before = text.slice(0, match.index).trim().split(/\s+/).filter(Boolean).slice(-2);
  const after = text.slice(match.index + match[0].length).trim().split(/\s+/).filter(Boolean).slice(0, 3);
  let medium = [...before, match[0], ...after].join(' ');
  while (DANGLING_WORD.test(medium)) medium = medium.replace(DANGLING_WORD, '');
  return medium;
};

/**
 * The first clause that settles the question wins, reading the opening clauses of each text in
 * the order given (the project's own Visual Style first, then the World look): a photographic
 * clause means no lock, a non-photographic medium locks to that medium. "not photorealistic"
 * is not a photographic clause. Locking a photographic project by mistake would strip its
 * lens and film wording, so anything unclear stays unlocked.
 */
export const resolveStyleLock = (...texts: Array<string | null | undefined>): StyleLock | null => {
  for (const text of texts) {
    const clauses = String(text || '').split(/[,;\n]+|\.\s+/)
      .map((clause) => clause.replace(NEGATED_PHOTO, ' ').trim())
      .filter(Boolean)
      .slice(0, LEADING_CLAUSES);
    for (const clause of clauses) {
      if (PHOTO_MEDIUM.test(clause) || PHOTOGRAPHED_CRAFT.test(clause)) return null;
      if (NON_PHOTO_MEDIUM.test(clause)) {
        const medium = tidyMedium(clause);
        if (medium) return { medium };
      }
      if (PHOTO_CUE.test(clause)) return null;
    }
  }
  return null;
};

const WRITER_NOTE_MEDIUM = /The project's art style is "([^"]+)"/;

/**
 * For the prompt writers, which get the project's style as one block of text: the lock the
 * editor decided on travels in that text as the writer note, so it is read back from there.
 */
export const styleLockFromBrief = (brief: string | null | undefined): StyleLock | null => {
  const match = WRITER_NOTE_MEDIUM.exec(String(brief || ''));
  return match ? { medium: match[1] } : resolveStyleLock(brief);
};

// ---------------------------------------------------------------------------
// Keeping photography wording out of a locked prompt

/** Adjectives that only ask for a photo; removed wherever they appear. */
const PHOTO_ADJECTIVES = /\s*\b(?:(?:hyper|ultra)[- ]?)?photo[- ]?real(?:istic|ism)?\b|\s*\bhyper[- ]?real(?:istic|ism)?\b|\s*\bultra[- ]?realistic\b/gi;
/** "A photo of …", "Cinematic film still of …" at the start of a sentence. */
const PHOTO_LEAD_IN = /^\s*(?:an?\s+)?(?:(?:cinematic|professional|editorial|candid|studio|raw|dslr)\s+)*(?:photo(?:graph)?|film still|movie still)\s+of\s+/i;
/** Short clauses that describe camera gear or film stock rather than the picture. */
const CAMERA_GEAR = /\b(?:(?:shot|filmed|captured) on (?:an? |the )?(?:arri|red\b|sony|blackmagic|imax|iphone|canon|nikon|leica|hasselblad|panavision|kodak|fuji|\d{1,3}\s?mm|film\b|digital\b)|\d{2,3}\s?mm|lens(?:es|ing)?|bokeh|depth of field|film grain|(?:subtle|visible|heavy|soft) grain|halation|dslr|mirrorless|kodak|fuji(?:film)?|portra|arri alexa|v-?raptor|sony venice|blackmagic|imax|film still|film stock|raw photo|photography|photo ?shoot)\b|\bf\/\d/i;
const GEAR_CLAUSE_MAX_WORDS = 8;

const capitalize = (text: string) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text);

/** One sentence of a prompt with the photography wording taken out; '' when nothing else is left. */
export const stripPhotoWording = (sentence: string): string => {
  let text = sentence.trim();
  if (!text) return '';
  // Dialogue and in-image text are quoted: never rewrite those.
  if (/["“”]/.test(text)) return text;
  const hadLeadIn = /^[A-Z]/.test(text);
  text = text
    .replace(PHOTO_LEAD_IN, '')
    .replace(PHOTO_ADJECTIVES, '')
    .replace(/\bstudio\s+(?=background|backdrop|lighting|light\b|setup|look\b)/gi, '')
    .replace(/\bseamless backdrop\b/gi, 'plain backdrop');
  const terminal = /[.!?]$/.test(text) ? text.slice(-1) : '';
  const clauses = text.replace(/[.!?]+$/, '').split(/\s*[,;]\s*/)
    .map((clause) => clause.trim())
    .filter((clause) => clause && !(CAMERA_GEAR.test(clause) && clause.split(/\s+/).length <= GEAR_CLAUSE_MAX_WORDS));
  if (clauses.length === 0) return '';
  const joined = clauses.join(', ').replace(/\s{2,}/g, ' ').replace(/^[,\s]+/, '').trim();
  if (!joined) return '';
  return `${hadLeadIn ? capitalize(joined) : joined}${terminal}`;
};

// ---------------------------------------------------------------------------
// What the lock adds to a prompt and to the prompt writers

const LOCK_LEAD = 'Art style: ';
const LOCK_TRAIL = 'Keep the whole image in this art style';

/** "family animation" is a look, but the model reads "family" as people (a retest drew a whole family into an empty bell room). */
const mediumForPrompt = (medium: string): string => medium.replace(/\bfamily[- ](animation|film|friendly)\b/gi, '$1');

export const styleLockLead = (lock: StyleLock) => `${LOCK_LEAD}${mediumForPrompt(lock.medium)}.`;

export const styleLockTrail = (lock: StyleLock, opts?: { allowNegative?: boolean }) =>
  `${LOCK_TRAIL}: every figure, face, hand, object and background is rendered in the ${mediumForPrompt(lock.medium)} style${opts?.allowNegative === false ? '' : ', never photorealistic'}.`;

/** A sentence an earlier adapt pass added (prompts of rendered shots are saved and adapted again). */
export const isStyleLockSentence = (sentence: string) => {
  const text = sentence.trim();
  return text.startsWith(LOCK_LEAD) || text.startsWith(LOCK_TRAIL);
};

/** Terms for models that take negatives as a parameter (Midjourney --no). */
export const STYLE_LOCK_NEGATIVES = ['photo', 'photorealistic'];

/** Extra instruction for the LLMs that write image prompts. */
export const styleLockWriterNote = (lock: StyleLock) =>
  `The project's art style is "${lock.medium}": describe the image as that kind of artwork (its line, colour, texture and composition). Do not use photography terms — no "photo", "photorealistic", lens or millimetre values, aperture, bokeh, depth of field, film grain, camera brands or "studio".`;

/** Sent with the project's style frame so the model copies its look, not its content. */
const ANCHOR_LEAD = 'One reference image is the project\'s style frame';
export const STYLE_ANCHOR_INSTRUCTION = `${ANCHOR_LEAD}: match its art style, linework, colour palette and surface texture exactly, but do not copy its subject, characters or composition.`;
export const isStyleAnchorSentence = (sentence: string) => sentence.trim().startsWith(ANCHOR_LEAD);

// ---------------------------------------------------------------------------
// World → Look

export type WorldLook = {
  /** Prompt text: the selected look presets, then the art direction notes. */
  style: string;
  /** Things the notes say must never appear; sent as negatives. */
  never: string[];
};

/**
 * A "never show" entry is sent to the image model as a thing to leave out. A rule about the film (not about what a picture
 * holds) turns into the opposite: "No shot shows danger to the birds" became "Avoid: shot shows danger to the birds" and
 * the bell room filled with pigeons, and "beeping between words" is a sound rule. Such entries are not picture terms.
 */
export const isPictureTerm = (term: string): boolean =>
  !/\bshots?\b|\b(?:shows|showing|depicts|depicting|contains|features|involves)\b|\b(?:narrat\w*|dialogue|voice\w*|music|audio|beep\w*|subtitles?|sound effects?)\b/i.test(term);

/** Cleans one never-show term: a title-card exception is dropped ("text in the picture except the title card" keeps "text in the picture"). */
export const cleanNeverTerm = (term: string): string => term.trim().replace(/\s+except\b.*$/i, '');

const NEVER_LEAD = /^(?:(?:must |should )?never(?: be)?(?: shown| show| seen| appears?| included?| used?| depict(?:ed)?)?|avoid|do not (?:show|include|use|depict)|don't (?:show|include|use|depict)|must not appear|not shown|no)\b\s*[:\-–—]?\s*/i;

/** Splits art direction notes into direction ("saffron and gold") and exclusions ("Never shown: gore, …"). */
export const splitLookNotes = (notes: string | null | undefined): { direction: string[]; never: string[] } => {
  const direction: string[] = [];
  const never: string[] = [];
  for (const raw of String(notes || '').split(/\n+|(?<=[.!?])\s+/)) {
    const sentence = raw.trim().replace(/[.!?]+$/, '').trim();
    if (!sentence) continue;
    if (NEVER_LEAD.test(sentence)) {
      for (const term of sentence.replace(NEVER_LEAD, '').split(/\s*[,;]\s*/)) {
        const cleaned = cleanNeverTerm(term.trim().replace(/^(?:and|or)\s+/i, ''));
        if (cleaned && isPictureTerm(cleaned)) never.push(cleaned);
      }
    } else {
      direction.push(sentence);
    }
  }
  return { direction, never: Array.from(new Set(never)) };
};

/**
 * "No specific remedy, dose, or named condition is ever shown" / "no modern packaging, branding" in the
 * universe's rules and technology level become things the images must not show.
 */
export const worldExclusions = (...texts: Array<string | null | undefined>): string[] => {
  const out: string[] = [];
  for (const text of texts) {
    for (const clause of String(text || '').split(/(?<=[.!?])\s+|\n+|;/)) {
      const match = /\b(?:no|never|without)\s+(?!as\b|longer\b|more\b)(.+?)[.!?]*$/i.exec(clause.trim());
      if (!match) continue;
      const body = match[1].replace(/\s+(?:is|are)\s+(?:ever\s+)?(?:shown|seen|used|allowed|spoken|included)\b.*$/i, '');
      for (const term of body.split(/\s*,\s*(?:or\s+|and\s+)?|\s+or\s+/i)) {
        const cleaned = cleanNeverTerm(term.trim().replace(/^(?:and|or|no|never|without)\s+/i, ''));
        if (cleaned && cleaned.length <= 40 && isPictureTerm(cleaned)) out.push(cleaned);
      }
    }
  }
  return Array.from(new Set(out));
};

const SETTING_LABEL_LIMIT = 60;
const SETTING_CHIP_LIMIT = 36;

/** A short label as it is; a longer comma-separated list of short chips cut to the leading chips that fit; a long note, nothing. */
export const fitSettingLabel = (raw: string): string => {
  const value = raw.trim().replace(/[.\s]+$/, '');
  if (!value) return '';
  if (value.length <= SETTING_LABEL_LIMIT) return value;
  const items = value.split(',').map((item) => item.trim()).filter(Boolean);
  if (items.length < 2 || items.some((item) => item.length > SETTING_CHIP_LIMIT)) return '';
  const kept: string[] = [];
  for (const item of items) {
    if ([...kept, item].join(', ').length > SETTING_LABEL_LIMIT) break;
    kept.push(item);
  }
  return kept.join(', ');
};

/**
 * Look ids a project lists that this version of the editor cannot find (neither a look of the project's own nor a built-in one).
 * They are skipped when images are made, so the World page and the agent tool say so instead of leaving it silent.
 */
export const unknownLookIds = (ids: unknown, known: Iterable<string>): string[] => {
  const have = new Set(known);
  const list = Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string' && id.trim().length > 0) : [];
  return Array.from(new Set(list.filter((id) => !have.has(id))));
};

export const buildWorldLook = (
  world: unknown,
  presets: ReadonlyArray<{ id: string; prompt: string; avoid?: string }>,
): WorldLook => {
  const source = (world && typeof world === 'object' ? world : {}) as { lookStyleIds?: unknown; lookNotes?: unknown; customLooks?: unknown; rules?: unknown; technologyLevel?: unknown; genre?: unknown; subGenre?: unknown; tone?: unknown; era?: unknown };
  const ids = Array.isArray(source.lookStyleIds) ? source.lookStyleIds.filter((id): id is string => typeof id === 'string') : [];
  // Looks the user defined in this project sit beside the built-in presets, in selection order.
  const custom = (Array.isArray(source.customLooks) ? source.customLooks : [])
    .filter((look): look is { id: string; prompt?: unknown; avoid?: unknown } => Boolean(look) && typeof look === 'object' && typeof (look as { id?: unknown }).id === 'string');
  const customNever: string[] = [];
  const presetPrompts = ids
    .map((id) => {
      const own = custom.find((look) => look.id === id);
      // A built-in look can carry an avoid list too (looks baked in from the user's Library do).
      const avoid = own ? own.avoid : presets.find((preset) => preset.id === id)?.avoid;
      if (typeof avoid === 'string') {
        for (const term of avoid.split(/\s*[,;\n]\s*/)) if (term.trim()) customNever.push(term.trim());
      }
      if (!own) return presets.find((preset) => preset.id === id)?.prompt?.trim();
      return typeof own.prompt === 'string' ? own.prompt.trim().replace(/[.\s]+$/, '') : '';
    })
    .filter((prompt): prompt is string => Boolean(prompt));
  const { direction, never } = splitLookNotes(typeof source.lookNotes === 'string' ? source.lookNotes : '');
  // Genre, story blend, tone and era are short labels in most projects; a long era or genre note is a description, not a look, so it stays out.
  // A list of several short chips that runs past the limit keeps the first chips that fit instead of being dropped whole.
  const setting = (['genre', 'subGenre', 'tone', 'era'] as const)
    .map((key) => fitSettingLabel(typeof source[key] === 'string' ? (source[key] as string) : ''))
    .filter(Boolean);
  return { style: [...presetPrompts, ...direction, ...setting].join(', '), never: Array.from(new Set([...customNever, ...never, ...worldExclusions(typeof source.rules === 'string' ? source.rules : '', typeof source.technologyLevel === 'string' ? source.technologyLevel : '')])) };
};

/** Joins style texts, leaving out a later part that an earlier one already says. */
export const joinStyleParts = (...parts: Array<string | null | undefined>): string => {
  const kept: string[] = [];
  for (const part of parts) {
    const text = String(part || '').trim();
    if (!text) continue;
    if (kept.some((existing) => existing.toLowerCase().includes(text.toLowerCase()))) continue;
    kept.push(text);
  }
  return kept.join(', ');
};

const MOODBOARD_STYLE_CATEGORIES = ['color_palette', 'lighting', 'composition'];
/**
 * The Moodboard notes that describe the look itself. The lighting and composition notes describe a scene ("close cosy
 * details in the bell room", "wide squares"), so a picture of one character or one object leaves them out.
 */
export const MOODBOARD_LOOK_ONLY_CATEGORIES = ['color_palette'];

/**
 * The look written in the Moodboard's notes (palette, lighting, composition) as style direction, with
 * "no ..." parts (no hard flash, no neon) set apart as things the images must not show.
 */
export const moodboardLook = (board: { items?: Array<{ kind?: string; text?: string; categoryId?: string }> } | null | undefined, categories: readonly string[] = MOODBOARD_STYLE_CATEGORIES): { direction: string[]; never: string[] } => {
  const direction: string[] = [];
  const never: string[] = [];
  for (const categoryId of categories) {
    for (const item of (board?.items || []).filter((entry) => entry.categoryId === categoryId && (entry.kind === 'note' || entry.kind === 'text') && entry.text?.trim())) {
      for (const raw of String(item.text).split(/[;\n]+|(?<=[.!?])\s+/)) {
        const clause = raw.trim().replace(/[.!?]+$/, '').trim();
        if (!clause) continue;
        if (/^(?:no|never|avoid|without)\b/i.test(clause)) never.push(...worldExclusions(clause));
        else direction.push(clause);
      }
    }
  }
  return { direction: Array.from(new Set(direction)), never: Array.from(new Set(never)) };
};
