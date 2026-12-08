/**
 * Text-only calls for the reference ranker (APP-451 phase 2): one request shape per provider, sent through the
 * same retrying sender as the vision review. The key goes only into the provider's own address and is removed from
 * error text. The transport is passed in so tests answer without a network.
 */
import type { VisionProviderId } from './visionReview.ts';
import { getModelProvider } from './modelProviderRegistry.ts';
import { postWithRetry, type ProviderCall, type VisionCallOptions } from './visionReviewProviders.ts';

/** Hosts that speak the OpenAI chat protocol. Their address and key slot come from the shared provider registry (plan 49). */
export const OPENAI_COMPATIBLE_TEXT_PROVIDERS = ['deepseek', 'moonshot', 'zai', 'dashscope'] as const;
export type OpenAiCompatibleTextProvider = (typeof OPENAI_COMPATIBLE_TEXT_PROVIDERS)[number];
export type TextProviderId = VisionProviderId | OpenAiCompatibleTextProvider;

export const isOpenAiCompatibleTextProvider = (provider: string): provider is OpenAiCompatibleTextProvider =>
  (OPENAI_COMPATIBLE_TEXT_PROVIDERS as readonly string[]).includes(provider);

const BUILT_IN_KEY_STORAGE: Record<VisionProviderId, string> = { gemini: 'gemini_api_key', openai: 'openai_api_key', anthropic: 'anthropic_api_key' };

/** The localStorage key that holds this provider's API key, as the Settings key cards write it. */
export const textProviderKeyStorage = (provider: TextProviderId): string =>
  isOpenAiCompatibleTextProvider(provider) ? getModelProvider(provider)?.keyStorage ?? `${provider}_api_key` : BUILT_IN_KEY_STORAGE[provider];

export const buildTextRequest = (provider: TextProviderId, model: string, apiKey: string, prompt: string): ProviderCall => {
  if (isOpenAiCompatibleTextProvider(provider)) {
    const baseUrl = getModelProvider(provider)?.baseUrl;
    if (!baseUrl) throw new Error(`No address is registered for ${provider}.`);
    // No response_format: these hosts are unverified for it, so the prompt asks for JSON and the parser strips fences.
    return {
      url: `${baseUrl.replace(/\/+$/, '')}/chat/completions`,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, temperature: 0, messages: [{ role: 'user', content: prompt }] }),
    };
  }
  if (provider === 'gemini') {
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0 },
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
        messages: [{ role: 'user', content: prompt }],
      }),
    };
  }
  return {
    url: 'https://api.anthropic.com/v1/messages',
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model,
      max_tokens: 1500,
      temperature: 0,
      messages: [{ role: 'user', content: prompt }],
    }),
  };
};

/** Ask the ranking model one question and return its raw text. Throws on a missing key or a provider failure. */
export const askRankingModel = async (
  provider: TextProviderId,
  model: string,
  apiKey: string,
  prompt: string,
  options: VisionCallOptions,
): Promise<string> => {
  if (!apiKey.trim()) throw new Error(`No ${provider} key is set.`);
  return postWithRetry(provider, apiKey, buildTextRequest(provider, model, apiKey, prompt), options, isOpenAiCompatibleTextProvider(provider) ? 'openai' : provider);
};
