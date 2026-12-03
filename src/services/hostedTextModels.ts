/**
 * Built-in text models of hosted providers that speak the OpenAI chat protocol
 * (plan 49, APP-279, phase 4). Each entry is listed in the shared registry so it
 * shows on the Models page and in every text picker.
 *
 * None of these has been run with a real key yet, so every one is
 * `not-verified`. The ids are the providers' own names at the time of writing;
 * "Fetch models" on the Models page asks the provider for the list it really
 * serves to your key, and a model can be added by hand there.
 */
import { MODEL_CAPABILITY_RECORDS, type ModelCapabilityRecord } from './modelCapabilityRegistry.ts';

type HostedTextModel = { id: string; label: string };

export const HOSTED_TEXT_MODELS: Readonly<Record<string, readonly HostedTextModel[]>> = {
  'openai-api': [
    { id: 'gpt-5', label: 'GPT-5' },
    { id: 'gpt-5-mini', label: 'GPT-5 mini' },
    { id: 'gpt-5-nano', label: 'GPT-5 nano' },
  ],
  anthropic: [
    { id: 'claude-opus-5-5', label: 'Claude Opus 5.5' },
    { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5' },
    { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5' },
    { id: 'claude-fable-5-2', label: 'Claude Fable 5.2' },
  ],
  openrouter: [
    { id: 'openai/gpt-5', label: 'GPT-5 (OpenRouter)' },
    { id: 'anthropic/claude-sonnet-4.5', label: 'Claude Sonnet 4.5 (OpenRouter)' },
    { id: 'google/gemini-2.5-pro', label: 'Gemini 2.5 Pro (OpenRouter)' },
    { id: 'meta-llama/llama-3.3-70b-instruct', label: 'Llama 3.3 70B (OpenRouter)' },
    { id: 'deepseek/deepseek-chat', label: 'DeepSeek Chat (OpenRouter)' },
    { id: 'qwen/qwen3-max', label: 'Qwen3 Max (OpenRouter)' },
    { id: 'moonshotai/kimi-k2', label: 'Kimi K2 (OpenRouter)' },
    { id: 'z-ai/glm-4.6', label: 'GLM 4.6 (OpenRouter)' },
    { id: 'mistralai/mistral-large', label: 'Mistral Large (OpenRouter)' },
    { id: 'x-ai/grok-4', label: 'Grok 4 (OpenRouter)' },
  ],
  deepseek: [
    { id: 'deepseek-chat', label: 'DeepSeek Chat' },
    { id: 'deepseek-reasoner', label: 'DeepSeek Reasoner' },
  ],
  moonshot: [
    { id: 'kimi-k2-0905-preview', label: 'Kimi K2' },
  ],
  zai: [
    { id: 'glm-4.6', label: 'GLM 4.6' },
    { id: 'glm-4.5-air', label: 'GLM 4.5 Air' },
  ],
  dashscope: [
    { id: 'qwen3-max', label: 'Qwen3 Max' },
    { id: 'qwen-plus', label: 'Qwen Plus' },
    { id: 'qwen-flash', label: 'Qwen Flash' },
  ],
  mistral: [
    { id: 'mistral-large-latest', label: 'Mistral Large' },
    { id: 'mistral-small-latest', label: 'Mistral Small' },
  ],
  xai: [
    { id: 'grok-4', label: 'Grok 4' },
  ],
  'minimax-api': [
    { id: 'MiniMax-M2', label: 'MiniMax M2' },
  ],
};

export const hostedTextRecordKey = (providerId: string, modelId: string) => `${providerId}:text:${modelId}`;

/** The id a picker stores for a hosted text model: provider and model together, so two providers never clash. */
export const hostedTextAlias = (providerId: string, modelId: string) => `${providerId}/${modelId}`;

export const buildHostedTextRecord = (providerId: string, model: HostedTextModel, extra: Partial<ModelCapabilityRecord> = {}): ModelCapabilityRecord => ({
  key: hostedTextRecordKey(providerId, model.id),
  label: model.label,
  provider: providerId,
  media: 'text',
  tasks: ['text-generation'],
  inputs: { prompt: true },
  status: 'integrated',
  verification: 'not-verified',
  availability: { kind: 'provider-configuration', providerSetting: providerId },
  entryPoints: ['settings', 'assistant'],
  aliases: { settings: [hostedTextAlias(providerId, model.id)], assistant: [hostedTextAlias(providerId, model.id)] },
  notes: 'Chat text through the provider\'s OpenAI-compatible API. Not run with a real key yet.',
  ...extra,
});

/** Adds the built-in hosted text models to the shared registry. Safe to call twice. */
export const registerHostedTextModels = (): void => {
  const known = new Set(MODEL_CAPABILITY_RECORDS.map((record) => record.key));
  for (const [providerId, models] of Object.entries(HOSTED_TEXT_MODELS)) {
    for (const model of models) {
      const record = buildHostedTextRecord(providerId, model);
      if (!known.has(record.key)) (MODEL_CAPABILITY_RECORDS as ModelCapabilityRecord[]).push(record);
    }
  }
};

registerHostedTextModels();
