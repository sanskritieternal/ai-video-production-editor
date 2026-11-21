// Files attached to an assistant message. Images go to the image model as before; documents are
// read as text and travel with the message, hidden from the chat bubble but sent to the model.

export type AttachedDocument = { name: string; text: string; clipped?: boolean };

/** Read with the browser's own text reader. */
const TEXT_EXTENSIONS = ['txt', 'md', 'markdown', 'json', 'csv', 'tsv', 'srt', 'vtt', 'fountain', 'yaml', 'yml', 'xml', 'html', 'log', 'rtf'];
/** Need a parser (PDF, Word, Excel). */
const PARSED_EXTENSIONS = ['pdf', 'docx', 'xlsx', 'xls'];

export const ASSISTANT_ATTACHMENT_ACCEPT = ['image/*', 'text/*', ...[...TEXT_EXTENSIONS, ...PARSED_EXTENSIONS].map((ext) => `.${ext}`)].join(',');

export const MAX_ATTACHED_DOCUMENTS = 5;
export const MAX_DOCUMENT_CHARS = 100_000;

export const fileExtension = (name: string): string => {
  const index = name.lastIndexOf('.');
  return index >= 0 ? name.slice(index + 1).toLowerCase() : '';
};

export type AttachmentKind = 'image' | 'text' | 'parsed' | 'unsupported';

export const attachmentKind = (file: { name: string; type?: string }): AttachmentKind => {
  const type = file.type || '';
  const extension = fileExtension(file.name);
  if (type.startsWith('image/')) return 'image';
  if (PARSED_EXTENSIONS.includes(extension)) return 'parsed';
  if (TEXT_EXTENSIONS.includes(extension) || type.startsWith('text/') || type === 'application/json') return 'text';
  return 'unsupported';
};

/** Keeps one document within the size the chat can carry, and says so when it was cut. */
export const clipDocumentText = (text: string, max = MAX_DOCUMENT_CHARS): { text: string; clipped: boolean } => {
  const clean = text.replace(/\u0000/g, '').trim();
  return clean.length > max ? { text: clean.slice(0, max), clipped: true } : { text: clean, clipped: false };
};

/** The text the model receives: the user's words followed by each attached document. */
export const composeMessageWithDocuments = (text: string, documents?: AttachedDocument[]): string => {
  const usable = (documents || []).filter((document) => document && document.text);
  if (usable.length === 0) return text;
  const blocks = usable.map((document) => {
    const name = document.name.replace(/["<>]/g, '');
    const note = document.clipped ? '\n[The file was longer; only the first part is included.]' : '';
    return `<attached_file name="${name}">\n${document.text}${note}\n</attached_file>`;
  });
  return [text.trim() || 'Please read the attached file.', ...blocks].join('\n\n');
};

export const formatFileSize = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
