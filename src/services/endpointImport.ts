/**
 * Reading an endpoint settings file (APP-590): pasted, chosen or fetched JSON that fills the Custom endpoints form.
 * It is data only, never code. Nothing is saved here: the form shows the result and the user saves it.
 * A file must not carry a key, and a field this app does not know is refused instead of being dropped quietly.
 *
 * Pure code (no browser state), so it runs under node's test runner.
 */
import { isLocalHostName, validateEndpointBaseUrl, type CustomEndpointModel } from './customEndpoints.ts';
import { ENDPOINT_MEDIA, mappingProblem, sanitizeMapping, type EndpointFormat, type EndpointMapping, type EndpointMedia } from './endpointMapping.ts';

export const ENDPOINT_IMPORT_MAX_CHARS = 100_000;

export type ImportedEndpoint = {
  media: EndpointMedia;
  format: EndpointFormat;
  label: string;
  baseUrl: string;
  models: CustomEndpointModel[];
  voice: string;
  /** Custom JSON only. */
  mapping?: EndpointMapping;
};

export type EndpointImportResult = { ok: true; endpoint: ImportedEndpoint } | { ok: false; error: string };

const TOP_FIELDS = ['type', 'format', 'name', 'baseUrl', 'models', 'voice', 'mapping'];
const TEXT_FIELDS = ['submitPath', 'textField', 'resultUrlField', 'base64Field', 'jobIdField', 'statusField', 'statusPath', 'downloadPath', 'errorField', 'authHeader'];
const LIST_FIELDS = ['completeValues', 'failureValues'];
const NUMBER_FIELDS = ['pollIntervalMs', 'maxPolls', 'requestTimeoutSec'];
const MAPPING_FIELDS = [...TEXT_FIELDS, ...LIST_FIELDS, ...NUMBER_FIELDS, 'requestBody', 'durationOptions'];

/** Names that hold a secret. `key` alone counts; `max_tokens` and the like do not. */
const SECRET_NAME = /^(?:key|token|secret|password|bearer|authorization|cookie)$|api[-_]?key|access[-_]?token|auth[-_]?token|client[-_]?secret/i;
const KEY_REFUSED = (name: string) => `The file contains a key or password field ("${name}"). Remove it. You type the key in the form after importing.`;

const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const secretIn = (value: unknown): string | null => {
  if (Array.isArray(value)) return value.map(secretIn).find(Boolean) || null;
  if (!isObject(value)) return null;
  for (const [name, entry] of Object.entries(value)) {
    // A placeholder or an empty value is not a secret.
    if (SECRET_NAME.test(name) && typeof entry === 'string' && entry.trim() && !/^\{\{\w+\}\}$/.test(entry)) return name;
    const inner = secretIn(entry);
    if (inner) return inner;
  }
  return null;
};

/** An AI often wraps its answer in a code block or adds a sentence around it: take the JSON object out. */
const jsonPart = (text: string): string => {
  const fenced = /```(?:json)?\s*\n([\s\S]*?)```/i.exec(text);
  const body = (fenced ? fenced[1] : text).trim();
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  return start >= 0 && end > start ? body.slice(start, end + 1) : body;
};

const parseModels = (value: unknown): CustomEndpointModel[] | null => {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;
  const models: CustomEndpointModel[] = [];
  for (const item of value) {
    const id = typeof item === 'string' ? item.trim() : isObject(item) && typeof item.id === 'string' ? item.id.trim() : '';
    if (!id) return null;
    const name = isObject(item) && typeof item.name === 'string' ? item.name.trim() : '';
    models.push({ id, label: name || id });
  }
  return models;
};

const typeProblem = (mapping: Record<string, unknown>): string | null => {
  const strings = (value: unknown) => Array.isArray(value) && value.every((item) => typeof item === 'string');
  const wrong = [
    ...TEXT_FIELDS.filter((name) => mapping[name] !== undefined && typeof mapping[name] !== 'string'),
    ...LIST_FIELDS.filter((name) => mapping[name] !== undefined && !strings(mapping[name])),
    ...NUMBER_FIELDS.filter((name) => mapping[name] !== undefined && typeof mapping[name] !== 'number'),
    ...(mapping.durationOptions !== undefined && !(Array.isArray(mapping.durationOptions) && mapping.durationOptions.every((item) => typeof item === 'number')) ? ['durationOptions'] : []),
  ];
  return wrong.length ? `"mapping.${wrong[0]}" has the wrong kind of value.` : null;
};

export const parseEndpointImport = (text: string): EndpointImportResult => {
  const fail = (error: string): EndpointImportResult => ({ ok: false, error });
  if (!text.trim()) return fail('There is nothing to import.');
  if (text.length > ENDPOINT_IMPORT_MAX_CHARS) return fail('That is too large for an endpoint file (more than 100,000 characters).');
  let data: unknown;
  try { data = JSON.parse(jsonPart(text)); }
  catch { return fail('This is not valid JSON. Paste the whole settings block, from { to }.'); }
  if (!isObject(data)) return fail('The file must hold one endpoint, as a JSON object.');

  const secret = secretIn(data);
  if (secret) return fail(KEY_REFUSED(secret));
  const unknown = Object.keys(data).find((name) => !TOP_FIELDS.includes(name));
  if (unknown) return fail(`Unknown field "${unknown}". The fields are: ${TOP_FIELDS.join(', ')}.`);

  const media = data.type as EndpointMedia;
  if (!ENDPOINT_MEDIA.includes(media)) return fail(`"type" must be one of: ${ENDPOINT_MEDIA.join(', ')}.`);
  if (data.format !== 'openai' && data.format !== 'json') return fail('"format" must be "openai" or "json".');
  const format: EndpointFormat = data.format === 'json' ? 'json' : 'openai';
  const label = typeof data.name === 'string' ? data.name.trim() : '';
  if (!label || label.length > 40) return fail('"name" must be 1 to 40 characters.');
  const checked = validateEndpointBaseUrl(typeof data.baseUrl === 'string' ? data.baseUrl : '');
  if (checked.ok === false) return fail(`"baseUrl": ${checked.error}`);
  const models = parseModels(data.models);
  if (!models) return fail('"models" must be a list of model ids, or of { "id", "name" } entries.');
  if (data.voice !== undefined && typeof data.voice !== 'string') return fail('"voice" must be text.');
  const base = { media, format, label, baseUrl: checked.baseUrl, models, voice: typeof data.voice === 'string' ? data.voice.trim() : '' };

  if (format === 'openai') {
    if (data.mapping !== undefined) return fail('An "openai" endpoint takes no "mapping". Use "format": "json" to describe the request yourself.');
    return { ok: true, endpoint: base };
  }
  if (!isObject(data.mapping)) return fail('A "json" endpoint needs a "mapping" object.');
  const raw = { ...data.mapping };
  const extra = Object.keys(raw).find((name) => !MAPPING_FIELDS.includes(name));
  if (extra) return fail(`Unknown field "mapping.${extra}". This app cannot do what it describes, or it is misspelled.`);
  // The body may be written as an object; the form keeps it as text.
  if (isObject(raw.requestBody)) raw.requestBody = JSON.stringify(raw.requestBody);
  if (typeof raw.requestBody !== 'string') return fail('"mapping.requestBody" must be the JSON request body.');
  try {
    const hidden = secretIn(JSON.parse(raw.requestBody));
    if (hidden) return fail(KEY_REFUSED(hidden));
  } catch { /* mappingProblem reports a body that is not JSON */ }
  const wrong = typeProblem(raw);
  if (wrong) return fail(wrong);
  const mapping = sanitizeMapping(raw, media);
  const problem = mappingProblem(mapping, media);
  if (problem) return fail(problem);
  return { ok: true, endpoint: { ...base, mapping } };
};

/** A direct link to a settings file: https on the internet, or a server on this computer or network. */
export const checkImportLink = (raw: string): { ok: true; url: string; host: string; local: boolean } | { ok: false; error: string } => {
  let url: URL;
  try { url = new URL(raw.trim()); } catch { return { ok: false, error: 'Enter the full link to the file.' }; }
  if (url.username || url.password) return { ok: false, error: 'Do not put a user name or password in the link.' };
  const host = url.hostname;
  const local = isLocalHostName(host);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) return { ok: false, error: 'A link on the internet must start with https://.' };
  if (!local && (url.port || /^[\d.]+$/.test(host) || host.includes(':'))) return { ok: false, error: 'Use a host name without a port number.' };
  url.hash = '';
  return { ok: true, url: url.href, host, local };
};

/** Fetches a settings file and reads it. No key or cookie goes with the request. */
export const importFromLink = async (url: string, fetchFn: typeof fetch): Promise<EndpointImportResult> => {
  try {
    const response = await fetchFn(url, { credentials: 'omit' });
    if (!response.ok) return { ok: false, error: `The link answered HTTP ${response.status}.` };
    const text = await response.text();
    if (/^\s*</.test(text)) return { ok: false, error: 'That link opens a web page, not a settings file. Use the direct link to the .json file.' };
    return parseEndpointImport(text);
  } catch (error) {
    return { ok: false, error: `The link could not be read: ${error instanceof Error ? error.message : String(error)}. If it forwards to another site, use the final link.` };
  }
};
