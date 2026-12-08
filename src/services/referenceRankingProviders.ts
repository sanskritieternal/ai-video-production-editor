/**
 * Text-only calls for the reference ranker (APP-451 phase 2): one request shape per provider, sent through the
 * same retrying sender as the vision review. The key goes only into the provider's own address and is removed from
 * error text. The transport is passed in so tests answer without a network.
 */
import type { VisionProviderId } from './visionReview.ts';
import { postWithRetry, type ProviderCall, type VisionCallOptions } from './visionReviewProviders.ts';

export const buildTextRequest = (provider: VisionProviderId, model: string, apiKey: string, prompt: string): ProviderCall => {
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
  provider: VisionProviderId,
  model: string,
  apiKey: string,
  prompt: string,
  options: VisionCallOptions,
): Promise<string> => {
  if (!apiKey.trim()) throw new Error(`No ${provider} key is set.`);
  return postWithRetry(provider, apiKey, buildTextRequest(provider, model, apiKey, prompt), options);
};
