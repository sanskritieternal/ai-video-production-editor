// Custom voice server: any server that turns text into speech over HTTP can be the voice of the Voice page.
// Two ways to talk to it:
//  - "openai": the OpenAI speech shape (POST /v1/audio/speech with { model, input, voice, response_format }).
//    VoiceStudio and voxwell both serve it (checked in their source on 2026-11-21, not run here).
//  - "template": your own JSON body with {{text}}, {{voice}}, {{language}}, {{speed}}, {{model}} and {{format}},
//    and where to find the audio in the answer. Covers servers with their own route (for example Mirli's /api/render).
// Pure code (no browser, no app state): it builds the request, checks the answer and explains failures, so it
// runs under node's test runner. The request itself is sent by the desktop app (electron/custom-voice-server.js).

export type VoiceServerMode = 'openai' | 'template';
export type VoiceServerFormat = 'wav' | 'mp3';

export type VoiceServerSettings = {
  /** Preset the form started from (informational). */
  preset: string;
  mode: VoiceServerMode;
  baseUrl: string;
  /** Header the key is sent in, and what comes before it ("Authorization" and "Bearer "). */
  keyHeader: string;
  keyPrefix: string;
  /** OpenAI mode: model name sent with every request (empty = not sent). */
  model: string;
  /** Sent only when set: not every server accepts it. */
  language: string;
  responseFormat: VoiceServerFormat;
  speechPath: string;
  /** Where the server lists its voices (empty = none; type the voice name yourself). */
  voicesPath: string;
  /** Template mode: route, JSON body and where the audio is in the answer ("" = the answer is the audio). */
  templatePath: string;
  templateBody: string;
  responsePath: string;
  /** Longest text sent in one request. Both servers checked cap it at 4096 characters. */
  maxChars: number;
  timeoutSeconds: number;
  /** The address is outside your network: the user has said that is intended. */
  allowOutside: boolean;
};

export const DEFAULT_VOICE_SERVER: VoiceServerSettings = {
  preset: 'other',
  mode: 'openai',
  baseUrl: '',
  keyHeader: 'Authorization',
  keyPrefix: 'Bearer ',
  model: 'tts-1',
  language: '',
  responseFormat: 'wav',
  speechPath: '/v1/audio/speech',
  voicesPath: '',
  templatePath: '/api/render',
  templateBody: '{\n  "text": "{{text}}",\n  "voice": "{{voice}}"\n}',
  responsePath: '',
  maxChars: 4000,
  timeoutSeconds: 180,
  allowOutside: false,
};

export type VoiceServerPreset = { id: string; label: string; note: string; settings: Partial<VoiceServerSettings> };

export const VOICE_SERVER_PRESETS: VoiceServerPreset[] = [
  {
    id: 'voicestudio',
    label: 'VoiceStudio (this computer)',
    note: 'Open-source voice studio, starts on port 3900. Voice = a saved voice name or id. Models such as OmniVoice have non-commercial weights; check the model you use. Outside this computer it needs the API key you set when you started it.',
    settings: { mode: 'openai', baseUrl: 'http://127.0.0.1:3900', model: 'tts-1', speechPath: '/v1/audio/speech', voicesPath: '/v1/audio/voices', language: '', responseFormat: 'wav' },
  },
  {
    id: 'voxwell',
    label: 'voxwell (this computer)',
    note: 'Open-source voice studio with MIT code and commercial-use models, starts on port 8765. Voice = a saved voice name or id; set the language (for example hi or de) below. It reads up to 4096 characters per request, and any speed other than normal or format other than WAV needs ffmpeg installed for voxwell.',
    settings: { mode: 'openai', baseUrl: 'http://127.0.0.1:8765', model: 'tts-1', speechPath: '/v1/audio/speech', voicesPath: '/api/voices', language: '', responseFormat: 'wav' },
  },
  {
    id: 'mirli',
    label: 'Mirli / Soundbox (this computer, template)',
    note: 'Starts on port 17494. This body is an example: change "model" to a model id installed in Mirli (its Models page lists them), and "voice" to a saved voice.',
    settings: {
      mode: 'template', baseUrl: 'http://127.0.0.1:17494', templatePath: '/api/render', voicesPath: '/api/voices', responsePath: '', responseFormat: 'wav',
      templateBody: '{\n  "model": "audiocpp-chatterbox",\n  "text": "{{text}}",\n  "voice": "{{voice}}",\n  "keep": false\n}',
    },
  },
  {
    id: 'openai',
    label: 'OpenAI (cloud, paid)',
    note: 'The OpenAI speech API. It is outside your network and costs money per character, so it needs an API key and the "Allow this outside service" box. Voices: alloy, ash, coral, echo, fable, nova, onyx, sage, shimmer.',
    settings: { mode: 'openai', baseUrl: 'https://api.openai.com', model: 'tts-1', speechPath: '/v1/audio/speech', voicesPath: '', language: '', responseFormat: 'mp3' },
  },
  {
    id: 'other',
    label: 'Other server (OpenAI-style)',
    note: 'Any server that answers POST /v1/audio/speech: LocalAI, a remote GPU machine, your own.',
    settings: { mode: 'openai' },
  },
];

// ---------------------------------------------------------------- addresses

export type HostKind = 'local' | 'lan' | 'tailscale' | 'outside';

export const HOST_KIND_LABELS: Record<HostKind, string> = {
  local: 'On this computer',
  lan: 'On your network',
  tailscale: 'On your Tailscale network',
  outside: 'Outside your network',
};

/** Where a host name or IP address is: this computer, your network, Tailscale, or somewhere else. */
export const classifyHost = (hostname: string): HostKind => {
  const host = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return 'outside';
  if (host === 'localhost' || host.endsWith('.localhost') || host === '::1' || /^127\./.test(host)) return 'local';
  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254)) return 'lan';
    if (a === 100 && b >= 64 && b <= 127) return 'tailscale';
    return 'outside';
  }
  if (host.includes(':')) {
    // IPv6: unique-local (fc00::/7) and link-local (fe80::/10) are the private ranges.
    if (/^f[cd][0-9a-f]{2}:/.test(host) || /^fe[89ab][0-9a-f]:/.test(host)) return 'lan';
    return 'outside';
  }
  if (host.endsWith('.ts.net')) return 'tailscale';
  if (host.endsWith('.local') || host.endsWith('.lan') || host.endsWith('.home.arpa') || !host.includes('.')) return 'lan';
  return 'outside';
};

/** `ok` says whether the rest is there: href, origin, host, kind and basePath when true, error when not. */
export type ParsedServerUrl = { ok: boolean; error?: string; href?: string; origin?: string; host?: string; kind?: HostKind; basePath?: string };

/**
 * The address typed into the form. Without http:// or https:// a name outside your network gets https://,
 * anything else http://. No sign-in in the address, and no query or fragment: the key has its own field.
 */
export const parseServerUrl = (value: string): ParsedServerUrl => {
  const text = String(value || '').trim();
  if (!text) return { ok: false, error: 'Enter the address of your voice server, for example http://127.0.0.1:3900.' };
  let url: URL;
  try {
    const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text);
    url = new URL(hasScheme ? text : `http://${text}`);
    if (!hasScheme && classifyHost(url.hostname) === 'outside') url = new URL(`https://${text}`);
  } catch {
    return { ok: false, error: 'This is not a complete address. Use something like http://127.0.0.1:3900 or https://voice.example.com.' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { ok: false, error: 'The address must start with http:// or https://.' };
  if (url.username || url.password) return { ok: false, error: 'Put the key in the API key field, not in the address.' };
  if (url.search || url.hash) return { ok: false, error: 'Leave the ? and # parts out of the address; put the route in the path fields below.' };
  const kind = classifyHost(url.hostname);
  if (kind === 'outside' && url.protocol === 'http:') return { ok: false, error: 'A server outside your network must use https://, so your text and key are not sent in the clear.' };
  const basePath = url.pathname.replace(/\/+$/, '');
  return { ok: true, href: `${url.origin}${basePath}`, origin: url.origin, host: url.host, kind, basePath };
};

/**
 * Base address plus a route. An absolute address is only allowed on the same server, so the key never
 * goes anywhere else. "http://host/v1" plus "/v1/audio/speech" does not repeat the /v1.
 */
export const joinServerUrl = (baseHref: string, route: string): string => {
  const base = new URL(`${baseHref.replace(/\/+$/, '')}/`);
  const text = String(route || '').trim();
  if (!text) throw new Error('A route is empty. Fill in the path fields.');
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) {
    const absolute = new URL(text);
    if (absolute.origin !== base.origin) throw new Error('The audio is on another server than the one you set. Requests stay on the server address.');
    return absolute.href;
  }
  if (text.startsWith('//')) throw new Error('A route cannot start with //.');
  let path = text.startsWith('/') ? text : `/${text}`;
  const prefix = base.pathname.replace(/\/+$/, '');
  if (prefix && path.startsWith(`${prefix}/`)) path = path.slice(prefix.length);
  return new URL(`${prefix}${path}`, base.origin).href;
};

// ---------------------------------------------------------------- templates

export const TEMPLATE_FIELDS = ['text', 'voice', 'language', 'speed', 'model', 'format'] as const;
export type TemplateField = typeof TEMPLATE_FIELDS[number];
const DROP = Symbol('drop');
const PLACEHOLDER = /\{\{\s*([a-z_]+)\s*\}\}/g;

/** The JSON body of a template, or why it cannot be used. Placeholders other than the six known ones are refused. */
export const parseTemplateBody = (text: string): { ok: boolean; value?: unknown; error?: string } => {
  let value: unknown;
  try { value = JSON.parse(String(text || '')); }
  catch (error) { return { ok: false, error: `The request body is not valid JSON (${error instanceof Error ? error.message : 'parse error'}).` }; }
  const unknown = new Set<string>();
  let found = false;
  const walk = (node: unknown) => {
    if (typeof node === 'string') {
      for (const match of node.matchAll(PLACEHOLDER)) {
        if ((TEMPLATE_FIELDS as readonly string[]).includes(match[1])) found = true; else unknown.add(match[1]);
      }
    } else if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') Object.values(node as Record<string, unknown>).forEach(walk);
  };
  walk(value);
  if (unknown.size) return { ok: false, error: `Unknown placeholder ${[...unknown].map((name) => `{{${name}}}`).join(', ')}. Use ${TEMPLATE_FIELDS.map((name) => `{{${name}}}`).join(', ')}.` };
  if (!found) return { ok: false, error: 'The body does not use {{text}}, so the server would never receive what to say.' };
  return { ok: true, value };
};

export type TemplateValues = Record<TemplateField, string | number | null>;

/**
 * Fills the placeholders. A value that is only a placeholder takes its value's type ({{speed}} becomes a
 * number) and is left out when the value is empty; inside a longer text it is inserted as text.
 */
export const fillTemplate = (template: unknown, values: TemplateValues): unknown => {
  const fill = (node: unknown): unknown => {
    if (typeof node === 'string') {
      const whole = node.match(/^\s*\{\{\s*([a-z_]+)\s*\}\}\s*$/);
      if (whole) {
        const value = values[whole[1] as TemplateField];
        return value === null || value === undefined || value === '' ? DROP : value;
      }
      return node.replace(PLACEHOLDER, (_all, name: string) => String(values[name as TemplateField] ?? ''));
    }
    if (Array.isArray(node)) return node.map(fill).filter((entry) => entry !== DROP);
    if (node && typeof node === 'object') {
      const out: Record<string, unknown> = {};
      for (const [key, entry] of Object.entries(node as Record<string, unknown>)) {
        const filled = fill(entry);
        if (filled !== DROP) out[key] = filled;
      }
      return out;
    }
    return node;
  };
  const result = fill(template);
  return result === DROP ? {} : result;
};

// ---------------------------------------------------------------- requests

export type ServerRequestSpec = {
  url: string;
  method: 'GET' | 'POST';
  headers: Record<string, string>;
  body?: string;
  timeoutMs: number;
};

const HEADER_NAME = /^[A-Za-z0-9-]{1,60}$/;

const authHeaders = (settings: VoiceServerSettings, apiKey: string): Record<string, string> => {
  const key = String(apiKey || '').trim();
  if (!key) return {};
  const name = (settings.keyHeader || 'Authorization').trim();
  if (!HEADER_NAME.test(name)) throw new Error(`"${name}" is not a valid header name for the key. Use something like Authorization or x-api-key.`);
  const prefix = String(settings.keyPrefix ?? '').replace(/[\r\n]/g, '');
  return { [name]: `${prefix}${key}` };
};

/** Why these settings cannot be used yet, or null. */
export const voiceServerProblem = (settings: VoiceServerSettings): string | null => {
  const parsed = parseServerUrl(settings.baseUrl);
  if (!parsed.ok) return parsed.error;
  if (parsed.kind === 'outside' && !settings.allowOutside) {
    return `${parsed.host} is outside your network. Your text (and key) would be sent there and it may cost money. Tick "Allow this outside service" if that is what you want.`;
  }
  if (settings.mode === 'template') {
    const body = parseTemplateBody(settings.templateBody);
    if (!body.ok) return body.error;
    if (!settings.templatePath.trim()) return 'Enter the route the template is sent to, for example /api/render.';
  } else if (!settings.speechPath.trim()) {
    return 'Enter the speech route, for example /v1/audio/speech.';
  }
  return null;
};

/** Outside services are paid until proven otherwise: confirmations and Auto choices treat them that way. */
export const voiceServerIsMetered = (settings: VoiceServerSettings): boolean => {
  const parsed = parseServerUrl(settings.baseUrl);
  return parsed.ok ? parsed.kind === 'outside' : false;
};

export type SpeechInput = { text: string; voice: string; /** Voice page speed change in percent, -50..+100. */ rate?: number };

const clampSpeed = (rate: number) => Math.round(Math.max(0.25, Math.min(4, 1 + (Number(rate) || 0) / 100)) * 100) / 100;

/** The request that makes one clip. */
export const buildSpeechRequest = (settings: VoiceServerSettings, apiKey: string, input: SpeechInput): { ok: boolean; spec?: ServerRequestSpec; error?: string } => {
  try {
    const problem = voiceServerProblem(settings);
    if (problem) return { ok: false, error: problem };
    const text = String(input.text || '').trim();
    if (!text) return { ok: false, error: 'There is no text to speak.' };
    const limit = Math.max(100, Math.min(100000, Math.round(settings.maxChars) || 4000));
    if (text.length > limit) {
      return { ok: false, error: `This clip is ${text.length} characters and the server takes at most ${limit} per request. Make shorter clips: choose "One clip per paragraph" or "One clip per line".` };
    }
    const parsed = parseServerUrl(settings.baseUrl);
    const speed = clampSpeed(input.rate ?? 0);
    const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'audio/*,application/json;q=0.5', ...authHeaders(settings, apiKey) };
    const timeoutMs = Math.max(5, Math.min(600, Math.round(settings.timeoutSeconds) || 180)) * 1000;
    if (settings.mode === 'template') {
      const body = fillTemplate(parseTemplateBody(settings.templateBody).value, {
        text, voice: input.voice || null, language: settings.language.trim() || null, speed: speed === 1 ? null : speed, model: settings.model.trim() || null, format: settings.responseFormat,
      });
      return { ok: true, spec: { url: joinServerUrl(parsed.href, settings.templatePath), method: 'POST', headers, body: JSON.stringify(body), timeoutMs } };
    }
    const body: Record<string, unknown> = { input: text, response_format: settings.responseFormat };
    if (settings.model.trim()) body.model = settings.model.trim();
    if (input.voice) body.voice = input.voice;
    if (speed !== 1) body.speed = speed;
    if (settings.language.trim()) body.language = settings.language.trim();
    return { ok: true, spec: { url: joinServerUrl(parsed.href, settings.speechPath), method: 'POST', headers, body: JSON.stringify(body), timeoutMs } };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
};

/** The request that lists the server's voices, or null when no route is set. */
export const buildVoicesRequest = (settings: VoiceServerSettings, apiKey: string): { ok: boolean; spec?: ServerRequestSpec; error?: string } => {
  try {
    const problem = voiceServerProblem(settings);
    if (problem) return { ok: false, error: problem };
    if (!settings.voicesPath.trim()) return { ok: false, error: 'This server has no voice list route set. Type the voice name yourself, or fill in the voices path.' };
    const parsed = parseServerUrl(settings.baseUrl);
    return { ok: true, spec: { url: joinServerUrl(parsed.href, settings.voicesPath), method: 'GET', headers: { Accept: 'application/json', ...authHeaders(settings, apiKey) }, timeoutMs: 30000 } };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
};

/** The request that downloads audio a template server answered with a link to. The link must be on the same server. */
export const buildDownloadRequest = (settings: VoiceServerSettings, apiKey: string, url: string): { ok: boolean; spec?: ServerRequestSpec; error?: string } => {
  try {
    const problem = voiceServerProblem(settings);
    if (problem) return { ok: false, error: problem };
    const parsed = parseServerUrl(settings.baseUrl);
    return { ok: true, spec: { url: joinServerUrl(parsed.href, url), method: 'GET', headers: { Accept: 'audio/*', ...authHeaders(settings, apiKey) }, timeoutMs: Math.max(5, Math.min(600, Math.round(settings.timeoutSeconds) || 180)) * 1000 } };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
};

// ---------------------------------------------------------------- answers

/** What the desktop app (or the browser) brings back from one request. */
export type ServerResponse = {
  /** The request got an answer with a 2xx status. */
  ok: boolean;
  status?: number;
  contentType?: string;
  bytes?: Uint8Array;
  /** The start of the answer as text, kept for error answers. */
  text?: string;
  /** Node's error code ("ECONNREFUSED") or one of ours ("TIMEOUT", "TOO_LARGE", "REDIRECT", "FETCH_FAILED", "BAD_REQUEST"). */
  code?: string;
  error?: string;
  /** Where a redirect pointed. */
  location?: string;
};

/** A failed answer from this server in plain words (the same text the speech call throws). */
export const voiceServerFailureMessage = (settings: VoiceServerSettings, response: ServerResponse, path?: string): string => {
  const parsed = parseServerUrl(settings.baseUrl);
  return explainVoiceServerFailure(response, { origin: parsed.ok ? parsed.origin : settings.baseUrl, path, timeoutSeconds: settings.timeoutSeconds });
};

export class VoiceServerError extends Error {
  code: string;
  constructor(message: string, code = 'FAILED') { super(message); this.name = 'VoiceServerError'; this.code = code; }
}

/** The message inside an error answer: {"error":{"message":…}}, {"detail":…}, {"message":…} or plain text. */
export const extractServerMessage = (text: string | undefined): string => {
  const raw = String(text || '').trim();
  if (!raw) return '';
  try {
    const json = JSON.parse(raw) as Record<string, unknown>;
    const error = json.error;
    if (typeof error === 'string') return error;
    if (error && typeof error === 'object' && typeof (error as Record<string, unknown>).message === 'string') return (error as Record<string, string>).message;
    if (typeof json.detail === 'string') return json.detail;
    if (Array.isArray(json.detail)) return json.detail.map((entry) => (entry && typeof entry === 'object' ? String((entry as Record<string, unknown>).msg ?? '') : String(entry))).filter(Boolean).join('; ');
    if (typeof json.message === 'string') return json.message;
    return '';
  } catch { /* not JSON */ }
  const printable = raw.replace(/[^\x20-\x7e -￿]/g, ' ').replace(/\s+/g, ' ').trim();
  return printable.startsWith('<') ? '' : printable.slice(0, 240);
};

/** A failure in plain words, with what to do about it. */
export const explainVoiceServerFailure = (response: ServerResponse, context: { origin: string; path?: string; timeoutSeconds?: number }): string => {
  const where = context.origin;
  const detail = extractServerMessage(response.text);
  const status = response.status;
  if (response.code === 'ECONNREFUSED') return `Nothing is listening at ${where}. Start the server, or check the address and port.`;
  if (response.code === 'ENOTFOUND' || response.code === 'EAI_AGAIN') return `The address ${where} could not be found. Check the spelling, and that you are on the right network.`;
  if (response.code === 'ECONNRESET' || response.code === 'EPIPE') return `The server at ${where} closed the connection. It may have crashed or run out of memory; check its log.`;
  if (response.code === 'EHOSTUNREACH' || response.code === 'ENETUNREACH' || response.code === 'ETIMEDOUT') return `The server at ${where} cannot be reached from this computer. Check that it is on, and on the same network (or Tailscale).`;
  if (response.code === 'CERT_HAS_EXPIRED' || /CERT|SSL|TLS/.test(response.code || '')) return `The secure connection to ${where} failed (${response.code}). Check the certificate, or use the address your server certificate was made for.`;
  if (response.code === 'TIMEOUT') return `The server at ${where} did not answer within ${context.timeoutSeconds ?? 180} seconds. Voices on a slow computer can take a long time; raise the timeout in the advanced settings.`;
  if (response.code === 'TOO_LARGE') return 'The server sent more audio than the app accepts for one clip. Make shorter clips.';
  if (response.code === 'REDIRECT') return `The server answered with a redirect${response.location ? ` to ${response.location}` : ''}. Put that address in the server field; the app does not follow redirects, so your key is never sent elsewhere.`;
  if (response.code === 'FETCH_FAILED') return `The browser could not reach ${where}. In the browser the server must allow this page (CORS); the desktop app has no such limit. Check that the server is running.`;
  if (response.code === 'BAD_REQUEST') return response.error || 'The request could not be sent.';
  if (status === 401) return `The server refused the key (HTTP 401). Check the API key, and the header it is sent in${detail ? `: ${detail}` : ''}.`;
  if (status === 403) return `The server refused the request (HTTP 403)${detail ? `: ${detail}` : ''}. The key may lack access, or the server only accepts this computer.`;
  if (status === 404) return `The server has no ${context.path || 'such route'} (HTTP 404)${detail ? `: ${detail}` : ''}. Check the route in the path fields, or pick the preset for your server.`;
  if (status === 405) return `The server does not accept this kind of request on ${context.path || 'that route'} (HTTP 405). Check the route.`;
  if (status === 400 || status === 422) return `The server could not use the request (HTTP ${status})${detail ? `: ${detail}` : ''}. Check the voice name, the language and the model.`;
  if (status === 413) return 'The server says the text is too long (HTTP 413). Make shorter clips.';
  if (status === 429) return 'The server is busy or rate-limiting (HTTP 429). Wait a moment, or make fewer clips at once.';
  if (status && status >= 500) return `The server failed while making the voice (HTTP ${status})${detail ? `: ${detail}` : ''}. Check its log; a model that is still loading, or too little memory, are common causes.`;
  if (status) return `The server answered HTTP ${status}${detail ? `: ${detail}` : ''}.`;
  return response.error || 'The voice server did not answer.';
};

const startsWith = (bytes: Uint8Array, text: string, at = 0) => text.split('').every((char, index) => bytes[at + index] === char.charCodeAt(0));

/** What kind of audio these bytes are, from their first bytes. Null when they do not look like audio. */
export const sniffAudio = (bytes: Uint8Array): { mimeType: string; extension: string } | null => {
  if (!bytes || bytes.length < 4) return null;
  if (startsWith(bytes, 'RIFF') && bytes.length >= 12 && startsWith(bytes, 'WAVE', 8)) return { mimeType: 'audio/wav', extension: 'wav' };
  if (startsWith(bytes, 'ID3')) return { mimeType: 'audio/mpeg', extension: 'mp3' };
  // A frame starts with 11 set bits. The two layer bits tell AAC (00) from MP3 (01, 10, 11).
  if (bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0) return { mimeType: 'audio/aac', extension: 'aac' };
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 && (bytes[1] & 0x06) !== 0) return { mimeType: 'audio/mpeg', extension: 'mp3' };
  if (startsWith(bytes, 'OggS')) return { mimeType: 'audio/ogg', extension: 'ogg' };
  if (startsWith(bytes, 'fLaC')) return { mimeType: 'audio/flac', extension: 'flac' };
  if (startsWith(bytes, 'ftyp', 4)) return { mimeType: 'audio/mp4', extension: 'm4a' };
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return { mimeType: 'audio/webm', extension: 'webm' };
  return null;
};

const readPath = (value: unknown, path: string): unknown => {
  if (!path.trim()) return value;
  return path.replace(/\[(\d+)\]/g, '.$1').replace(/^\./, '').split('.').reduce<unknown>((current, key) => {
    if (!current || typeof current !== 'object') return undefined;
    return Object.prototype.hasOwnProperty.call(current, key) ? (current as Record<string, unknown>)[key] : undefined;
  }, value);
};

const decodeBase64 = (text: string): Uint8Array => {
  const clean = text.replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

export type SpeechResult = { kind: 'audio'; bytes: Uint8Array; mimeType: string; extension: string } | { kind: 'download'; url: string };

/**
 * Turns the server's answer into audio, or into an address to download it from (template mode with a
 * response path that holds a link). Anything else is an error that says what came back.
 */
export const parseSpeechResponse = (settings: VoiceServerSettings, response: ServerResponse): SpeechResult => {
  const parsed = parseServerUrl(settings.baseUrl);
  const origin = parsed.ok ? parsed.origin : settings.baseUrl;
  if (!response.ok) {
    throw new VoiceServerError(explainVoiceServerFailure(response, { origin, path: settings.mode === 'template' ? settings.templatePath : settings.speechPath, timeoutSeconds: settings.timeoutSeconds }), response.code || (response.status ? `HTTP_${response.status}` : 'FAILED'));
  }
  const bytes = response.bytes;
  if (!bytes || !bytes.length) throw new VoiceServerError(`The server at ${origin} answered without any audio.`, 'EMPTY');
  const audio = sniffAudio(bytes);
  if (audio) return { kind: 'audio', bytes, ...audio };

  // Not audio: in template mode with a response path, the audio may be inside JSON (base64 or a link).
  const asText = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, Math.min(bytes.length, 20 * 1024 * 1024)));
  if (settings.mode === 'template' && settings.responsePath.trim()) {
    let json: unknown;
    try { json = JSON.parse(asText); } catch { json = undefined; }
    const found = readPath(json, settings.responsePath.trim());
    if (typeof found === 'string' && found.trim()) {
      const value = found.trim();
      if (/^https?:\/\//i.test(value)) return { kind: 'download', url: joinServerUrl(parsed.href, value) };
      try {
        const decoded = decodeBase64(value);
        const sniffed = sniffAudio(decoded);
        if (sniffed) return { kind: 'audio', bytes: decoded, ...sniffed };
      } catch { /* not base64 */ }
      throw new VoiceServerError(`"${settings.responsePath}" in the answer is neither audio nor a link to audio.`, 'NOT_AUDIO');
    }
    const fields = json && typeof json === 'object' ? Object.keys(json as Record<string, unknown>).slice(0, 6).join(', ') : '';
    const said = extractServerMessage(asText);
    throw new VoiceServerError(`The answer has nothing at "${settings.responsePath}"${fields ? ` (it has: ${fields})` : ''}. Check the response path against what the server sends${said ? ` (it said: ${said})` : ''}.`, 'NO_FIELD');
  }
  const said = extractServerMessage(asText);
  throw new VoiceServerError(`The server answered, but not with audio${response.contentType ? ` (${response.contentType.split(';')[0]})` : ''}${said ? `. It said: ${said}` : ''}. ${settings.mode === 'template' ? 'If the audio is inside JSON, fill in the response path.' : 'Check that this route makes speech.'}`, 'NOT_AUDIO');
};

export type ServerVoice = { id: string; label: string };

/** Voices from the shapes seen: a list, { voices: [] } or { data: [] }, of names or objects with id, voice_id or name. */
export const parseVoiceList = (json: unknown): ServerVoice[] => {
  const list = Array.isArray(json) ? json
    : json && typeof json === 'object' ? ((json as Record<string, unknown>).voices ?? (json as Record<string, unknown>).data ?? (json as Record<string, unknown>).items) : undefined;
  if (!Array.isArray(list)) return [];
  const out: ServerVoice[] = [];
  const seen = new Set<string>();
  for (const entry of list) {
    let id = '';
    let label = '';
    if (typeof entry === 'string') { id = entry; label = entry; }
    else if (entry && typeof entry === 'object') {
      const record = entry as Record<string, unknown>;
      const name = typeof record.name === 'string' ? record.name : '';
      id = String(record.id ?? record.voice_id ?? record.voiceId ?? name ?? '').trim();
      label = name || id;
      const extra = [record.language, record.type ?? record.source].filter((part) => typeof part === 'string' && part).join(' · ');
      if (extra && label) label = `${label} · ${extra}`;
    }
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, label: label || id });
  }
  return out;
};

/** Short name of the server for clip names: "127.0.0.1:3900". */
export const serverHostLabel = (settings: Pick<VoiceServerSettings, 'baseUrl'>): string => {
  const parsed = parseServerUrl(settings.baseUrl);
  return parsed.ok ? parsed.host : 'server';
};

/** Keeps only fields that belong to the settings, with the right types, on top of the defaults. */
export const sanitizeVoiceServer = (value: unknown): VoiceServerSettings => {
  const input = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const text = (key: keyof VoiceServerSettings, max = 4000) => (typeof input[key] === 'string' ? (input[key] as string).slice(0, max) : DEFAULT_VOICE_SERVER[key] as string);
  const number = (key: 'maxChars' | 'timeoutSeconds', min: number, max: number) => {
    const n = Number(input[key]);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : DEFAULT_VOICE_SERVER[key];
  };
  return {
    preset: text('preset', 40),
    mode: input.mode === 'template' ? 'template' : 'openai',
    baseUrl: text('baseUrl', 300).trim(),
    keyHeader: text('keyHeader', 60),
    keyPrefix: text('keyPrefix', 20),
    model: text('model', 120),
    language: text('language', 20),
    responseFormat: input.responseFormat === 'mp3' ? 'mp3' : 'wav',
    speechPath: text('speechPath', 200),
    voicesPath: text('voicesPath', 200),
    templatePath: text('templatePath', 200),
    templateBody: text('templateBody', 4000),
    responsePath: text('responsePath', 200),
    maxChars: number('maxChars', 100, 100000),
    timeoutSeconds: number('timeoutSeconds', 5, 600),
    allowOutside: input.allowOutside === true,
  };
};

/** What is stored for the API key: the key and the server it belongs to. */
export type StoredServerKey = { origin: string; key: string };

/** The key together with the server address it was typed for. */
export const bindKeyToServer = (key: string, baseUrl: string): StoredServerKey | null => {
  const parsed = parseServerUrl(baseUrl);
  const clean = String(key || '').trim();
  return parsed.ok && clean ? { origin: parsed.origin as string, key: clean } : null;
};

/**
 * The key to send to this server: only when it was typed for the same server (scheme, host and port). Change the
 * address to another server and the key stays behind, so it is never sent to a server it was not meant for.
 */
export const keyForServer = (stored: StoredServerKey | null | undefined, baseUrl: string): string => {
  const parsed = parseServerUrl(baseUrl);
  return parsed.ok && stored && stored.origin === parsed.origin ? String(stored.key || '') : '';
};
