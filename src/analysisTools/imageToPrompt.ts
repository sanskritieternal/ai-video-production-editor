/**
 * Bulk image to prompt (plan 38, step 2): the instruction sent with each picture, the cleaning of the reply, the file
 * rules and the CSV. The model call and the file reading are the caller's; this module is pure.
 */
import { LIMITS, STYLE_GUARD_RULES } from './guards.ts';
import { toCsv } from './csv.ts';

export const IMAGE_EXTENSIONS = /\.(png|jpe?g|webp)$/i;

export const mimeFromName = (name: string): 'image/png' | 'image/jpeg' | 'image/webp' | null => {
  const ext = /\.([A-Za-z0-9]+)$/.exec(name || '')?.[1]?.toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'webp') return 'image/webp';
  return null;
};

/** One picture to read: the checked file the page holds. */
export type PictureInput = { id: string; name: string; mimeType: string; base64: string; size: number };

export const IMAGE_PROMPT_INSTRUCTION = [
  'Write ONE prompt for a text-to-image model that would make a picture like the one attached.',
  'Cover, in this order and as comma-separated clauses: the subject, the setting, the composition and camera framing, the lighting, the colour palette, and the medium or style.',
  'Use 40 to 90 words. Plain text only: no markdown, no quotation marks, no label, no explanation.',
  ...STYLE_GUARD_RULES,
  'Return only the prompt.',
].join(' ');

/** The text of a reply as one prompt line, or an error sentence the table can show. */
export const cleanPromptReply = (reply: string): string => {
  let text = String(reply || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  text = text.replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/i, '').trim();
  text = text.replace(/^(?:here(?:'s| is) (?:the |a )?(?:image |generation )?prompt:?|(?:image |generation )?prompt\s*[:：-])\s*/i, '').trim();
  text = text.replace(/^["“'‘]+|["”'’]+$/g, '').replace(/\s*\n+\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (!text) throw new Error('The model sent back no prompt for this picture.');
  return text.length > 1500 ? `${text.slice(0, 1497).replace(/[\s,;]+\S*$/, '')}...` : text;
};

export type PictureRow = {
  id: string;
  fileName: string;
  size: number;
  status: 'queued' | 'running' | 'done' | 'error' | 'stopped';
  attempts: number;
  prompt?: string;
  error?: string;
  /** Set when the file was refused before any request (damaged, not a PNG, JPEG or WebP, too large). */
  refusal?: string;
};

export type PictureCheckVerdict = { name: string; ok: boolean; reason?: string; size?: number };

/**
 * What the table starts with: a row for each file, refused ones marked at once. `maxImagesPerRun` is the hard cap;
 * files past it are listed as refused with the reason, not dropped silently.
 */
export const makePictureRows = (files: ReadonlyArray<{ id: string; name: string; size: number; verdict: PictureCheckVerdict }>): PictureRow[] =>
  files.map((file, index) => {
    const refusal = index >= LIMITS.maxImagesPerRun
      ? `Only the first ${LIMITS.maxImagesPerRun} pictures are read in one run.`
      : file.size > LIMITS.maxImageBytes
        ? `It is larger than ${Math.round(LIMITS.maxImageBytes / 1048576)} MB.`
        : !file.verdict.ok ? `It could not be read (${file.verdict.reason || 'damaged or not a PNG, JPEG or WebP picture'}).` : undefined;
    return { id: file.id, fileName: file.name, size: file.size, status: refusal ? 'error' as const : 'queued' as const, attempts: 0, ...(refusal ? { refusal, error: refusal } : {}) };
  });

export const runnable = (rows: ReadonlyArray<PictureRow>) => rows.filter((row) => !row.refusal && row.status !== 'done');

export const IMAGE_CSV_COLUMNS = [
  { key: 'file_name', header: 'file_name' },
  { key: 'prompt', header: 'prompt' },
  { key: 'model', header: 'model' },
  { key: 'date', header: 'date' },
] as const;

/** One row per picture that has a prompt: file name, prompt, the model that wrote it, the date. Failed pictures are left out. */
export const imageRowsToCsv = (rows: ReadonlyArray<PictureRow>, meta: { model: string; date: string }): string =>
  toCsv(IMAGE_CSV_COLUMNS, rows.filter((row) => row.status === 'done' && row.prompt).map((row) => ({ file_name: row.fileName, prompt: row.prompt, model: meta.model, date: meta.date })));

/** YYYY-MM-DD in local time. */
export const localDate = (now: Date = new Date()): string => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
