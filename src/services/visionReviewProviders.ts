/**
 * HTTP adapters for the vision review (APP-502 stage 1a). One request shape per provider, the same review request
 * for each. The transport is passed in, so tests can answer without a network. The key goes only into the
 * provider's own address and is removed from any error text.
 */
import type { VisionProviderId, VisionReviewRequest } from './visionReview.ts';
import { getModelProvider } from './modelProviderRegistry.ts';
import { geminiApiUrl } from './geminiBaseUrl.ts';

/** Hosts that speak the OpenAI chat protocol. Their address comes from the shared provider registry (plan 49). */
export const OPENAI_COMPATIBLE_HOSTS = ['deepseek', 'moonshot', 'zai', 'dashscope'] as const;
export type OpenAiCompatibleHost = (typeof OPENAI_COMPATIBLE_HOSTS)[number];
export const isOpenAiCompatibleHost = (provider: string): provider is OpenAiCompatibleHost =>
  (OPENAI_COMPATIBLE_HOSTS as readonly string[]).includes(provider);

export type VisionTransport = (url: string, init: { method: 'POST'; headers: Record<string, string>; body: string }) => Promise<{ status: number; text: () => Promise<string> }>;

export const VISION_PROMPT = (request: VisionReviewRequest, criteria: readonly string[]): string => [
  'You are checking one finished video clip against the approved reference images for its shot.',
  'The first images are the references (each labelled by name). The later images are frames sampled from the clip, labelled with their timestamp in seconds.',
  `Shot description: ${request.shotDescription}`,
  `Score each criterion from 0 (clearly different) to 100 (matches the references). Criteria: ${criteria.join(', ')}.`,
  'For each criterion give confidence from 0 to 1, the timestamps of frames that show the problem, and a short explanation.',
  'Also give one short correction suggestion if anything drifted.',
  'Answer with JSON only, in this shape:',
  '{"criteria":[{"criterion":"identity","score":0,"confidence":0,"frameTimestamps":[0],"explanation":""}],"correction":""}',
].join('\n');

type Part = { mimeType: string; base64: string; label: string };

const parts = (request: VisionReviewRequest): Part[] => [
  ...request.references.map((ref) => ({ mimeType: ref.mimeType, base64: ref.base64, label: `Reference: ${ref.name}` })),
  ...request.frames.map((frame) => ({ mimeType: frame.mimeType, base64: frame.base64, label: `Clip frame at ${frame.timestampSec}s` })),
];

/** Build the request for one provider. Exported so tests can check the exact shape sent. */
export const buildVisionRequest = (
  provider: VisionProviderId,
  model: string,
  apiKey: string,
  request: VisionReviewRequest,
): { url: string; headers: Record<string, string>; body: string } => {
  const criteria = request.criteria ?? [];
  const prompt = VISION_PROMPT(request, criteria);
  const images = parts(request);
  if (provider === 'gemini') {
    return {
      url: geminiApiUrl(`/v1beta/models/${encodeURIComponent(model)}:generateContent`),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [
            ...images.flatMap((image) => [{ text: image.label }, { inline_data: { mime_type: image.mimeType, data: image.base64 } }]),
            { text: prompt },
          ],
        }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0 },
      }),
    };
  }
  if (provider === 'moonshot' || provider === 'deepseek') {
    // Image input as a base64 data URL in an image_url part, as each host's vision guide shows. No response_format and no
    // temperature: not verified for these hosts, so the prompt asks for JSON and the parser strips fences.
    const baseUrl = getModelProvider(provider)?.baseUrl;
    if (!baseUrl) throw new Error(`No address is registered for ${provider}.`);
    return {
      url: `${baseUrl.replace(/\/+$/, '')}/chat/completions`,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [{
          role: 'user',
          content: [
            ...images.flatMap((image) => [
              { type: 'text', text: image.label },
              { type: 'image_url', image_url: { url: `data:${image.mimeType};base64,${image.base64}` } },
            ]),
            { type: 'text', text: prompt },
          ],
        }],
      }),
    };
  }
  if (provider === 'openai') {
    return {
      url: 'https://api.openai.com/v1/chat/completions',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [{
          role: 'user',
          content: [
            ...images.flatMap((image) => [
              { type: 'text', text: image.label },
              { type: 'image_url', image_url: { url: `data:${image.mimeType};base64,${image.base64}` } },
            ]),
            { type: 'text', text: prompt },
          ],
        }],
      }),
    };
  }
  return {
    url: 'https://api.anthropic.com/v1/messages',
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model,
      max_tokens: 2000,
      temperature: 0,
      messages: [{
        role: 'user',
        content: [
          ...images.flatMap((image) => [
            { type: 'text', text: image.label },
            { type: 'image', source: { type: 'base64', media_type: image.mimeType, data: image.base64 } },
          ]),
          { type: 'text', text: prompt },
        ],
      }],
    }),
  };
};

/** Pull the model's text out of each provider's reply. */
export const extractVisionText = (provider: VisionProviderId, responseText: string): string => {
  let data: any;
  try {
    data = JSON.parse(responseText);
  } catch {
    throw new Error('The provider reply was not JSON.');
  }
  if (provider === 'gemini') {
    const text = data?.candidates?.[0]?.content?.parts?.map((part: any) => part?.text ?? '').join('') ?? '';
    if (!text) throw new Error('Gemini returned no text.');
    return text;
  }
  if (provider === 'openai') {
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text) throw new Error('OpenAI returned no text.');
    return text;
  }
  const text = (data?.content ?? []).filter((block: any) => block?.type === 'text').map((block: any) => block.text).join('');
  if (!text) throw new Error('Anthropic returned no text.');
  return text;
};

/** Remove the key from text that might echo it back. */
const redact = (text: string, apiKey: string): string => (apiKey ? text.split(apiKey).join('[key]') : text).slice(0, 300);

export type VisionCallOptions = { transport: VisionTransport; attempts?: number; wait?: (ms: number) => Promise<void> };

export type ProviderCall = { url: string; headers: Record<string, string>; body: string };

/** POST one prepared call. Retries rate limits, server errors and network failures; never retries a bad request or a bad key. Returns the model's text. */
export const postWithRetry = async (
  provider: string,
  apiKey: string,
  call: ProviderCall,
  options: VisionCallOptions,
  /** The reply format, when the provider is not one of the three built in (the OpenAI-compatible hosts use 'openai'). */
  shape: VisionProviderId = provider as VisionProviderId,
): Promise<string> => {
  if (!apiKey.trim()) throw new Error(`No ${provider} key is set.`);
  const attempts = Math.max(1, options.attempts ?? 3);
  const wait = options.wait ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  let lastError = 'The request did not run.';
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    let response: { status: number; text: () => Promise<string> };
    try {
      response = await options.transport(call.url, { method: 'POST', headers: call.headers, body: call.body });
    } catch (error) {
      lastError = redact(error instanceof Error ? error.message : 'Network error.', apiKey);
      if (attempt < attempts) await wait(500 * 2 ** (attempt - 1));
      continue;
    }
    const text = await response.text();
    if (response.status >= 200 && response.status < 300) return extractVisionText(shape, text);
    lastError = `${provider} answered ${response.status}: ${redact(text, apiKey)}`;
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable) break;
    if (attempt < attempts) await wait(500 * 2 ** (attempt - 1));
  }
  throw new Error(lastError);
};

/** Send one review. */
export const sendVisionReview = async (
  provider: VisionProviderId,
  model: string,
  apiKey: string,
  request: VisionReviewRequest,
  options: VisionCallOptions,
): Promise<string> => {
  if (!apiKey.trim()) throw new Error(`No ${provider} key is set.`);
  return postWithRetry(provider, apiKey, buildVisionRequest(provider, model, apiKey, request), options, isOpenAiCompatibleHost(provider) ? 'openai' : provider);
};
