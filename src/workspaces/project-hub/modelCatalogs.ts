// The Project Hub image, video and 3D model lists. They stay in one file so they register in the model capability registry in a fixed order.

import type { EndpointModelId } from '../../services/aiProviderDefaults';
import { endpointLabel, endpointOptions } from '../../services/endpointPages';
import { defineModelCatalog } from '../../services/modelCapabilityRegistry';
import { FAL_VIDEO_CATALOG } from '../../services/falVideoCatalog';
import { DOP_ENTRY, HIGGSFIELD_IMAGE_MODELS } from '../../services/higgsfieldService';
import logoGemini from '../../assets/logos/logo_gemini_1772276093848.png';
import logoNanabanana from '../../assets/logos/logo_nanabanana_1772276159682.png';
import logoOpenai from '../../assets/logos/logo_openai_1772276078244.png';
import logoGrok from '../../assets/logos/logo_grok_1772276108537.png';
import logoSeedream from '../../assets/logos/logo_seedream_1772276120681.png';
import logoBytedance from '../../assets/logos/logo_bytedance_1772276133419.png';
import logoQwen from '../../assets/logos/logo_qwen_1772276147335.png';

/**
 * Some catalog entries name the maker, not the service that runs the model. Each of these was traced to its call in the Project Hub's
 * generators (APP-281): the Seedream, Qwen, Seedance, Wan and Kling entries and GPT Image 1.5 all call Replicate models
 * (bytedance/*, qwen/*, wan-video/*, kwaivgi/*, openai/gpt-image-1.5); Nano Banana is the Gemini image model.
 * The label shown to the user stays the same; only the registry's "needs a key for" setting changes.
 */
export const HUB_SERVICE_BY_LABEL: Record<string, string> = { Bytedance: 'replicate', Qwen: 'replicate', Seedream: 'replicate', OpenAI: 'replicate', Banana: 'gemini' };

export const hubServiceFor = (provider: string): string => HUB_SERVICE_BY_LABEL[provider] || provider;
export const LOCAL_COMFY_IMAGE_MODELS = new Set<string>(['flux-3-klein-local', 'qwen-image-21-local', 'qwen-image-21-turbo-local', 'z-image-turbo-local', 'flux-2-klein-4b-local']);
export const isLocalImageModel = (model: string) => model === 'draw-things' || LOCAL_COMFY_IMAGE_MODELS.has(model);

/** Concept models that take reference images next to the prompt, so the project's style frame can be sent along. */
export const STYLE_FRAME_CONCEPT_MODELS = new Set<string>(['veo-studio-image', 'gemini-pro', 'wan-2.7-image-pro', 'wan-2.7-pro-fal', 'nano-banana-2-fal', 'nano-banana-21-fal', 'firered', 'qwen-image-21-fal', 'machgen-flux2-dev', 'machgen-hidream-o1', 'nano', 'nano-21', 'seedream', 'gpt-image-2-fal', 'seedream-v5-pro-edit-fal', 'krea-2-large-fal', 'krea-3-edit-fal', 'flux-3-edit-fal']);

/** Storyboard models that rework their first input image: a style frame in that slot would become the picture. */
export const STORYBOARD_FIRST_IMAGE_IS_BASE = new Set<string>(['flux-klein', 'flux-2-turbo', 'qwen-2512', 'qwen', 'qwen-multiangle', 'qwen-multiangle-fal']);

/** Storyboard models that render from the prompt alone and never see the reference images. */
export const STORYBOARD_TEXT_ONLY_MODELS = new Set<string>(['qwen-max-fal', 'seedream-v5-lite-fal', 'seedream-v5-pro-fal', 'ideogram-v4-fal', 'krea-3-fal', 'flux-3-fal', 'gpt-image-2-fal-t2i', 'grok-image', 'grok-image-fal', 'z-image', 'krea-2-turbo-fal', 'midjourney']);

export type Environment3dEngine = 'hunyuan3d-v3' | 'rodin-v2.5' | 'trellis-2' | 'marble-views';

export const ENVIRONMENT_3D_ENGINES: Array<{ id: Environment3dEngine; label: string; short: string }> = defineModelCatalog(['project-hub', 'assistant'], '3d', [
    { id: 'hunyuan3d-v3', label: 'Blockout · Hunyuan3D v3 (front/back/left/right)', short: 'Hunyuan3D v3' },
    { id: 'rodin-v2.5', label: 'Blockout · Rodin 2.5 (up to 5 views)', short: 'Rodin 2.5' },
    { id: 'trellis-2', label: 'Blockout · Trellis 2 (base image)', short: 'Trellis 2' },
    { id: 'marble-views', label: 'World · Marble from views', short: 'Marble world' },
], (option) => ({
    tasks: ['object-generation'],
    inputs: { prompt: true, image: 'required', references: option.id !== 'trellis-2' },
    availability: { kind: 'provider-configuration', providerSetting: option.id === 'marble-views' ? 'worldlabs' : 'fal' },
    notes: option.id === 'marble-views'
        ? 'World Labs route is integrated but has no live returned-world evidence in this environment.'
        : 'Cloud mesh route is integrated but has no live mesh artifact evidence in this environment.',
}));

export const ENVIRONMENT_3D_STORAGE_KEY = 'environment_3d_engine_v1';

export type ReferenceImageModel =
    | EndpointModelId
    | 'auto'
    | 'imagen'
    | 'nano'
    | 'gemini-pro'
    | 'veo-studio-image'
    | 'grok-image'
    | 'grok-image-fal'
    | 'wan-2.7-image-pro'
    | 'wan-2.7-pro-fal'
    | 'nano-banana-2-fal'
    | 'nano-21'
    | 'nano-banana-21-fal'
    | 'firered'
    | 'z-image'
    | 'z-turbo'
    | 'flux'
    | 'flux-klein'
    | 'flux-2-turbo'
    | 'gpt-image-2-fal-t2i'
    | 'gpt-image-2-fal'
    | 'gpt-image-1.5'
    | 'seedream'
    | 'seedream-v5-lite-fal'
    | 'seedream-v5-pro-fal'
    | 'seedream-v5-pro-edit-fal'
    | 'krea-2-large-fal'
    | 'krea-2-turbo-fal'
    | 'ideogram-v4-fal'
    | 'krea-3-fal'
    | 'krea-3-edit-fal'
    | 'flux-3-fal'
    | 'flux-3-edit-fal'
    | 'qwen'
    | 'qwen-2512'
    | 'qwen-max-fal'
    | 'qwen-multiangle'
    | 'qwen-multiangle-fal'
    | 'qwen-image-21-fal'
    | 'machgen-flux2-dev'
    | 'machgen-hidream-o1'
    | 'midjourney'
    | 'draw-things'
    | 'flux-3-klein-local'
    | 'qwen-image-21-local'
    | 'qwen-image-21-turbo-local'
    | 'z-image-turbo-local'
    | 'flux-2-klein-4b-local'
    | 'soul-standard-hf'
    | 'soul-2-hf'
    | 'soul-cinema-hf';

export type MarketingImageModel = ReferenceImageModel | 'nano-banana-pro';

export type FilmingVideoModel =
    | EndpointModelId
    | 'auto'
    | 'custom-video'
    | 'ltx-23-local'
    | 'gemini-omni-1.1-flash'
    | 'veo-3.1-fast-generate-preview'
    | 'veo-3.1-generate-preview'
    | 'seedance-1.5-pro'
    | 'seedance-2.0-fal'
    | 'seedance-2.0-omni-fal'
    | 'seedance-2.5-t2v-fal'
    | 'seedance-2.5-i2v-fal'
    | 'seedance-2.5-omni-fal'
    | 'minimax-h3-reference-fal'
    | 'wan-2.2-i2v-fast'
    | 'wan-2.7-t2v-fal'
    | 'wan-2.7-i2v-fal'
    | 'ltx-2-fast'
    | 'ltx-2.3-fast'
    | 'ltx-2.3-pro'
    | 'ltx-audio-to-video'
    | 'p-video'
    | 'kling-v2.5-turbo-pro'
    | 'kling-v2.6-motion-control'
    | 'kling-o3-pro-fal'
    | 'kling-v3-pro-i2v-fal'
    | 'kling-v3-pro-t2v-fal'
    | 'pixverse-c1-reference-fal'
    | 'grok-imagine-i2v-fal'
    | 'aurora-fal'
    | 'grok-imagine-video'
    | 'kling-v3-std-fal'
    | 'kling-v3-4k-fal'
    | 'minimax-h3-fal'
    | 'hailuo-2.3-fal'
    | 'pixverse-v6-fal'
    | 'ltx-2.5-pro-fal'
    | 'wan-3.0-fal'
    | 'wan-3.0-prime-fal'
    | 'higgsfield-dop-lite';

export const REFERENCE_MODEL_LABELS: Record<ReferenceImageModel, string> = {
    'veo-studio-image': 'VEO Studio Nano Banana Pro',
    auto: 'Auto (best for the shot)',
    imagen: 'Imagen 4',
    'gemini-pro': 'Gemini 3 Pro',
    nano: 'Nano Banana 2',
    'grok-image': 'Grok Image',
    'grok-image-fal': 'Grok Imagine (FAL)',
    'wan-2.7-image-pro': 'WAN 2.7 Image Pro',
    'wan-2.7-pro-fal': 'WAN 2.7 Pro (FAL)',
    'nano-banana-2-fal': 'Nano Banana 2 (FAL)',
    'nano-21': 'Nano Banana 2.1',
    'nano-banana-21-fal': 'Nano Banana 2.1 (FAL)',
    'draw-things': 'Draw Things (Local)',
    'flux-3-klein-local': 'FLUX.3 Klein (Local)',
    'qwen-image-21-local': 'Qwen Image 2.1 (Local)',
    'qwen-image-21-turbo-local': 'Qwen Image 2.1 Turbo (Local)',
    'z-image-turbo-local': 'Z-Image Turbo (Local)',
    'flux-2-klein-4b-local': 'FLUX.2 Klein 4B (Local)',
    firered: 'FireRed Edit',
    'z-image': 'Z-Image',
    'z-turbo': 'Z-Turbo',
    flux: 'Flux 1.1 Pro',
    'flux-klein': 'Flux 2 Klein',
    'flux-2-turbo': 'Flux 2 Turbo',
    'gpt-image-2-fal-t2i': 'GPT Image 2 (FAL)',
    'gpt-image-2-fal': 'GPT Image 2 Edit (FAL)',
    'gpt-image-1.5': 'GPT Image 1.5',
    seedream: 'Seedream 4.5',
    'seedream-v5-lite-fal': 'Seedream v5 Lite (FAL)',
    'seedream-v5-pro-fal': 'Seedream 5.0 Pro (FAL)',
    'seedream-v5-pro-edit-fal': 'Seedream 5.0 Pro Edit (FAL)',
    'krea-2-large-fal': 'Krea 2 Large (FAL)',
    'krea-2-turbo-fal': 'Krea 2 Turbo (FAL)',
    'ideogram-v4-fal': 'Ideogram 4 (FAL)',
    'krea-3-fal': 'Krea 3 (FAL)',
    'krea-3-edit-fal': 'Krea 3 Edit (FAL)',
    'flux-3-fal': 'FLUX.3 (FAL)',
    'flux-3-edit-fal': 'FLUX.3 Edit (FAL)',
    midjourney: 'Midjourney · Jeff',
    'soul-standard-hf': 'Higgsfield Soul (Higgsfield)',
    'soul-2-hf': 'Higgsfield Soul 2 (Higgsfield)',
    'soul-cinema-hf': 'Higgsfield Soul Cinema (Higgsfield)',
    qwen: 'Qwen 2511',
    'qwen-2512': 'Qwen 2512',
    'qwen-max-fal': 'Qwen Image Max (FAL)',
    'qwen-multiangle': 'Qwen Multi-Angle',
    'qwen-multiangle-fal': 'Qwen Image Max Edit (FAL)',
    'qwen-image-21-fal': 'Qwen Image 2.1 (FAL)',
    'machgen-flux2-dev': 'FLUX.2 dev (MachGen)',
    'machgen-hidream-o1': 'HiDream O1 (MachGen)',
};

export const MARKETING_MODEL_LABELS: Record<MarketingImageModel, string> = {
    ...REFERENCE_MODEL_LABELS,
    'nano-banana-pro': 'Nano Banana Pro',
};

export const REFERENCE_MODEL_OPTIONS: Array<{ id: ReferenceImageModel; label: string; provider: string; icon?: string; goodFor?: string; badge?: string }> = defineModelCatalog(['project-hub', 'auto-routing', 'assistant'], 'image', [
    { id: 'veo-studio-image', label: 'VEO Studio Nano Banana Pro', provider: 'VEO Studio', goodFor: 'Uses the saved local VEO Studio API connection' },
    { id: 'auto', label: 'Auto (best for the shot)', provider: 'Studio', goodFor: 'Picks Nano Banana / GPT Image 2 for people, Krea 2 for creatures and stylised art, Seedream 5 Pro for environments, Ideogram for typography', badge: '✨ Auto' },
    { id: 'imagen', label: 'Imagen 4', provider: 'Google', icon: logoGemini, goodFor: 'Cinematic quality and stylized artistic renders' },
    { id: 'gemini-pro', label: 'Gemini 3 Pro', provider: 'Google', icon: logoGemini, goodFor: 'Prompt adherence and complex reasoning' },
    { id: 'nano-21', label: 'Nano Banana 2.1', provider: 'Google', icon: logoNanabanana, goodFor: 'Newest Nano Banana: conversational editing, up to 14 references, up to 4K', badge: '🆕 New' },
    { id: 'nano', label: 'Nano Banana 2', provider: 'Banana', icon: logoNanabanana, goodFor: 'Speed, photorealism and detailed context', badge: '⭐ Recommended' },
    { id: 'wan-2.7-image-pro', label: 'WAN 2.7 Image Pro', provider: 'Replicate', icon: logoBytedance, goodFor: '4K-capable generation and multi-image editing in one model' },
    { id: 'nano-banana-21-fal', label: 'Nano Banana 2.1 (FAL)', provider: 'FAL', icon: logoNanabanana, goodFor: 'Newest Nano Banana through FAL, up to 14 references and 4K', badge: '🆕 New' },
    { id: 'nano-banana-2-fal', label: 'Nano Banana 2 (FAL)', provider: 'FAL', icon: logoNanabanana, goodFor: 'Fast and photorealistic generation' },
    { id: 'wan-2.7-pro-fal', label: 'WAN 2.7 Pro (FAL)', provider: 'FAL', icon: logoBytedance, goodFor: 'High-detail cinematic generation with reference-aware editing' },
    { id: 'grok-image', label: 'Grok Image', provider: 'xAI', icon: logoGrok, goodFor: 'Creative and diverse artistic generations' },
    { id: 'grok-image-fal', label: 'Grok Imagine (FAL)', provider: 'FAL', icon: logoGrok, goodFor: 'Creative rendering through FAL' },
    { id: 'z-image', label: 'Z-Image', provider: 'Replicate', goodFor: 'Fast and general-purpose', badge: '⭐ Recommended' },
    { id: 'z-turbo', label: 'Z-Turbo', provider: 'Replicate', goodFor: 'Maximum speed lightweight generation', badge: '⚡ Fastest' },
    { id: 'flux', label: 'Flux 1.1 Pro', provider: 'Replicate', goodFor: 'High fidelity and prompt adherence' },
    { id: 'flux-klein', label: 'Flux 2 Klein', provider: 'Replicate', goodFor: 'Fast and reliable standard generation' },
    { id: 'flux-2-turbo', label: 'Flux 2 Turbo', provider: 'Replicate', goodFor: 'Extremely fast real-time image generation', badge: '⚡ Fast' },
    { id: 'firered', label: 'FireRed Edit', provider: 'Replicate', goodFor: 'Multi-reference contextual editing and continuity-preserving redraws' },
    { id: 'gpt-image-2-fal-t2i', label: 'GPT Image 2 (FAL)', provider: 'FAL', icon: logoOpenai, goodFor: 'High-end text rendering, prompt adherence, and detailed photoreal generation' },
    { id: 'gpt-image-2-fal', label: 'GPT Image 2 Edit (FAL)', provider: 'FAL', icon: logoOpenai, goodFor: 'Reference-aware concept art and storyboard continuity with strong prompt adherence' },
    { id: 'gpt-image-1.5', label: 'GPT Image 1.5', provider: 'OpenAI', icon: logoOpenai, goodFor: 'Versatile and highly detailed artistic styles' },
    { id: 'seedream', label: 'Seedream 4.5', provider: 'Seedream', icon: logoSeedream, goodFor: 'Exceptional cinematic realism and depth' },
    { id: 'seedream-v5-lite-fal', label: 'Seedream v5 Lite (FAL)', provider: 'FAL', icon: logoSeedream, goodFor: 'Fast cinematic realism and detailed environments', badge: '⭐ Recommended' },
    { id: 'seedream-v5-pro-fal', label: 'Seedream 5.0 Pro (FAL)', provider: 'FAL', icon: logoSeedream, goodFor: 'Flagship realism, dense layouts and native text', badge: '⭐ Recommended' },
    { id: 'seedream-v5-pro-edit-fal', label: 'Seedream 5.0 Pro Edit (FAL)', provider: 'FAL', icon: logoSeedream, goodFor: 'Reference-aware storyboard continuity, keeps the rest of the frame intact' },
    { id: 'krea-2-large-fal', label: 'Krea 2 Large (FAL)', provider: 'FAL', goodFor: 'Aesthetic-first concept art with film-stock looks' },
    { id: 'krea-2-turbo-fal', label: 'Krea 2 Turbo (FAL)', provider: 'FAL', goodFor: 'Fast Krea look for quick concept passes', badge: '⚡ Fast' },
    { id: 'ideogram-v4-fal', label: 'Ideogram 4 (FAL)', provider: 'FAL', goodFor: 'Typography, posters and title cards with clean text' },
    { id: 'krea-3-fal', label: 'Krea 3 (FAL)', provider: 'FAL', goodFor: 'Krea\'s newest model for polished, art-directed concept frames' },
    { id: 'krea-3-edit-fal', label: 'Krea 3 Edit (FAL)', provider: 'FAL', goodFor: 'Keeps characters and products consistent across shots from your concept refs (up to 8)' },
    { id: 'flux-3-fal', label: 'FLUX.3 (FAL)', provider: 'FAL', goodFor: 'Photoreal detail and prompt adherence, up to 4K' },
    { id: 'flux-3-edit-fal', label: 'FLUX.3 Edit (FAL)', provider: 'FAL', goodFor: 'Multi-reference continuity (up to 10 refs) that leaves the rest of the frame untouched' },
    { id: 'midjourney', label: 'Midjourney · Jeff', provider: 'Midjourney', goodFor: 'Your own Midjourney account, driven by a background browser agent. Returns the 4-grid as versions; storyboard shots get concept refs as --oref / --sref', badge: '🧭 Agent' },
    ...HIGGSFIELD_IMAGE_MODELS.map((model) => ({ id: model.id as ReferenceImageModel, label: model.label, provider: 'Higgsfield', goodFor: model.goodFor, badge: model.badge })),
    { id: 'draw-things', label: 'Draw Things (Local)', provider: 'Local', goodFor: 'Whatever model is loaded in Draw Things on this Mac; turn on its API server (Local AI → Draw Things)' },
    { id: 'flux-3-klein-local', label: 'FLUX.3 Klein (Local)', provider: 'Local', goodFor: 'ComfyUI on this machine; edits from a base image or sketch (download in Local AI)' },
    { id: 'qwen-image-21-local', label: 'Qwen Image 2.1 (Local)', provider: 'Local', goodFor: 'ComfyUI on this machine; text, layouts and reference edits (download in Local AI)' },
    { id: 'qwen-image-21-turbo-local', label: 'Qwen Image 2.1 Turbo (Local)', provider: 'Local', goodFor: 'Fast local Qwen passes through ComfyUI (download in Local AI)' },
    { id: 'z-image-turbo-local', label: 'Z-Image Turbo (Local)', provider: 'Local', goodFor: 'Fast local text-to-image through ComfyUI (download in Local AI)' },
    { id: 'flux-2-klein-4b-local', label: 'FLUX.2 Klein 4B (Local)', provider: 'Local', goodFor: 'Lightweight local FLUX through ComfyUI (download in Local AI)' },
    { id: 'qwen', label: 'Qwen 2511', provider: 'Qwen', icon: logoQwen, goodFor: 'Strong multilingual support and diverse aesthetic styles' },
    { id: 'qwen-2512', label: 'Qwen 2512', provider: 'Qwen', icon: logoQwen, goodFor: 'Improved aesthetic logic and detailed composition' },
    { id: 'qwen-max-fal', label: 'Qwen Image Max (FAL)', provider: 'FAL', icon: logoQwen, goodFor: 'Maximum quality multilingual generation' },
    { id: 'qwen-multiangle', label: 'Qwen Multi-Angle', provider: 'Qwen', icon: logoQwen, goodFor: 'Consistent character generation across angles' },
    { id: 'qwen-multiangle-fal', label: 'Qwen Image Max Edit (FAL)', provider: 'FAL', icon: logoQwen, goodFor: 'High fidelity and detailed image editing workflows' },
    { id: 'qwen-image-21-fal', label: 'Qwen Image 2.1 (FAL)', provider: 'FAL', icon: logoQwen, goodFor: 'Generation and editing in one model: combines up to 10 concept refs, strong text, up to 2K', badge: '🆕 New' },
    { id: 'machgen-flux2-dev', label: 'FLUX.2 dev (MachGen)', provider: 'MachGen', goodFor: 'Open-weights FLUX.2 on your MachGen key; edits from up to 4 concept refs' },
    { id: 'machgen-hidream-o1', label: 'HiDream O1 (MachGen)', provider: 'MachGen', goodFor: 'Open-weights HiDream O1 on your MachGen key; text-to-image only' },
], (option) => {
    const editOnly = option.id.includes('edit') || option.id === 'firered' || option.id.includes('multiangle');
    return {
        tasks: editOnly ? ['image-edit'] : ['text-to-image'],
        inputs: { prompt: true, ...(editOnly ? { image: 'required' as const, references: true } : {}) },
        ...(option.id === 'veo-studio-image' ? {
            verification: 'live-output-verified' as const,
            evidence: {
                checkedAt: '2026-11-07', entryPoint: 'project-hub' as const,
                source: 'future-improve/provider-output-retest.md',
                artifactChecks: ['decoded JPEG output', 'reference regeneration', 'project save and reload'],
            },
        } : {}),
        availability: option.id === 'auto'
            ? { kind: 'built-in-routing' as const }
            : option.provider === 'Local'
                ? { kind: 'local-setup' as const, providerSetting: option.provider }
                : { kind: 'provider-configuration' as const, providerSetting: hubServiceFor(option.provider) },
    };
});

export const FILMING_VIDEO_MODELS: FilmingVideoModel[] = [
    'auto',
    'custom-video',
    'ltx-23-local',
    'gemini-omni-1.1-flash',
    'veo-3.1-fast-generate-preview',
    'veo-3.1-generate-preview',
    'seedance-1.5-pro',
    'seedance-2.0-fal',
    'seedance-2.0-omni-fal',
    'seedance-2.5-t2v-fal',
    'seedance-2.5-i2v-fal',
    'seedance-2.5-omni-fal',
    'minimax-h3-reference-fal',
    'wan-2.2-i2v-fast',
    'wan-2.7-t2v-fal',
    'wan-2.7-i2v-fal',
    'ltx-2-fast',
    'ltx-2.3-fast',
    'ltx-2.3-pro',
    'ltx-audio-to-video',
    'p-video',
    'kling-v2.5-turbo-pro',
    'kling-v2.6-motion-control',
    'kling-o3-pro-fal',
    'kling-v3-pro-i2v-fal',
    'kling-v3-pro-t2v-fal',
    'pixverse-c1-reference-fal',
    'grok-imagine-i2v-fal',
    'aurora-fal',
    'grok-imagine-video',
    ...(FAL_VIDEO_CATALOG.map((entry) => entry.id) as FilmingVideoModel[]),
    'higgsfield-dop-lite',
];

export const FILMING_VIDEO_MODEL_OPTIONS: Array<{ id: FilmingVideoModel; label: string; provider: string; icon?: string; goodFor?: string; badge?: string }> = defineModelCatalog(['project-hub', 'auto-routing', 'assistant'], 'video', [
    { id: 'custom-video', label: 'Custom self-hosted video', provider: 'Local', goodFor: 'Uses the custom API mapping in Settings → AI providers' },
    { id: 'auto', label: 'Auto (best for the shot)', provider: 'Studio', goodFor: 'Veo for dialogue, Kling v3 for human performance, Seedance 2.5 for action, commercial and long takes, Omni engines when references must match', badge: '✨ Auto' },
    { id: 'ltx-23-local', label: 'LTX-2.3 (Local ComfyUI)', provider: 'Local', goodFor: 'Self-hosted video through ComfyUI; install the model in Local AI first' },
    { id: 'gemini-omni-1.1-flash', label: 'Gemini Omni Flash', provider: 'Google', icon: logoGemini, goodFor: 'Short video with audio from a prompt or image' },
    { id: 'veo-3.1-fast-generate-preview', label: 'Veo 3.1 Fast (Replicate)', provider: 'Replicate', icon: logoGemini, goodFor: 'Fast cinematic video with audio generation' },
    { id: 'veo-3.1-generate-preview', label: 'Veo 3.1 HQ (Replicate)', provider: 'Replicate', icon: logoGemini, goodFor: 'Highest quality cinematic video with audio' },
    { id: 'grok-imagine-video', label: 'Grok Imagine (Text)', provider: 'xAI', icon: logoGrok, goodFor: 'Creative text-to-video generation' },
    { id: 'seedance-1.5-pro', label: 'Seedance 1.5 Pro', provider: 'Bytedance', icon: logoBytedance, goodFor: 'Fluid motion and dance choreography' },
    { id: 'seedance-2.0-fal', label: 'Seedance 2.0 I2V (FAL)', provider: 'FAL', icon: logoBytedance, goodFor: 'Image-to-video with optional end frame and synced audio', badge: '⭐ Recommended' },
    { id: 'seedance-2.0-omni-fal', label: 'Seedance 2.0 Omni (FAL)', provider: 'FAL', icon: logoBytedance, goodFor: 'Native multi-reference video with optional audio/video refs' },
    { id: 'seedance-2.5-i2v-fal', label: 'Seedance 2.5 I2V (FAL)', provider: 'FAL', icon: logoBytedance, goodFor: 'Newest ByteDance model: 4-30s single shot, synced audio, up to 1080p', badge: '⭐ Recommended' },
    { id: 'seedance-2.5-omni-fal', label: 'Seedance 2.5 Omni (FAL)', provider: 'FAL', icon: logoBytedance, goodFor: 'Up to 30 image refs plus video and audio cues, 4-30s' },
    { id: 'minimax-h3-reference-fal', label: 'MiniMax H3 Reference (FAL)', provider: 'FAL', goodFor: 'Hailuo 3 from up to 9 reference images (cast, location, props), no start frame needed; 768P native, up to 4K' },
    { id: 'seedance-2.5-t2v-fal', label: 'Seedance 2.5 T2V (FAL)', provider: 'FAL', icon: logoBytedance, goodFor: 'Text-only shots with native audio, 4-30s' },
    { id: 'wan-2.2-i2v-fast', label: 'Wan 2.2 I2V Fast', provider: 'Bytedance', icon: logoBytedance, goodFor: 'Fast image-to-video at low cost', badge: '💰 Cheapest' },
    { id: 'wan-2.7-t2v-fal', label: 'WAN 2.7 (FAL) T2V', provider: 'FAL', icon: logoBytedance, goodFor: 'Cinematic text-to-video with optional driving audio' },
    { id: 'wan-2.7-i2v-fal', label: 'WAN 2.7 (FAL) I2V', provider: 'FAL', icon: logoBytedance, goodFor: 'High-quality image-to-video with optional end frame and audio', badge: '⭐ Recommended' },
    { id: 'pixverse-c1-reference-fal', label: 'PixVerse C1 Reference (FAL)', provider: 'FAL', goodFor: 'Named subject/background reference video generation' },
    { id: 'grok-imagine-i2v-fal', label: 'Grok Imagine (FAL) I2V', provider: 'FAL', icon: logoGrok, goodFor: 'Creative image-to-video via FAL' },
    { id: 'kling-v2.6-motion-control', label: 'Kling 2.6 Motion Control', provider: 'Bytedance', icon: logoBytedance, goodFor: 'Precise motion control with reference video' },
    { id: 'kling-v2.5-turbo-pro', label: 'Kling 2.6 Turbo Pro', provider: 'Bytedance', icon: logoBytedance, goodFor: 'Fast turbo video generation' },
    { id: 'kling-o3-pro-fal', label: 'Kling O3 Pro (FAL)', provider: 'FAL', icon: logoBytedance, goodFor: 'High quality with optional reference video' },
    { id: 'kling-v3-pro-i2v-fal', label: 'Kling v3 Pro (FAL) I2V', provider: 'FAL', icon: logoBytedance, goodFor: 'Top-tier image-to-video quality', badge: '⭐ Recommended' },
    { id: 'kling-v3-pro-t2v-fal', label: 'Kling v3 Pro (FAL) T2V', provider: 'FAL', icon: logoBytedance, goodFor: 'Top-tier text-to-video quality' },
    { id: 'aurora-fal', label: 'Creatify Aurora (FAL)', provider: 'FAL', goodFor: 'Voice-driven avatar video generation' },
    { id: 'ltx-2-fast', label: 'LTX 2 Fast', provider: 'Replicate', goodFor: 'Ultra-fast experimental video generation', badge: '⚡ Fast' },
    { id: 'ltx-2.3-fast', label: 'LTX 2.3 Fast', provider: 'Replicate', goodFor: 'Fast 2.3 generation with end-frame guidance', badge: '⚡ Fast' },
    { id: 'ltx-2.3-pro', label: 'LTX 2.3 Pro', provider: 'Replicate', goodFor: 'Higher quality multimodal generation with optional audio', badge: '⭐ Recommended' },
    { id: 'ltx-audio-to-video', label: 'LTX Audio-to-Video', provider: 'Replicate', goodFor: 'Drive shots from audio and optional key art' },
    { id: 'p-video', label: 'P-Video', provider: 'Replicate', goodFor: 'Flexible text/image/audio video generation with draft mode' },
    ...FAL_VIDEO_CATALOG.map((entry) => ({ id: entry.id as FilmingVideoModel, label: entry.label, provider: 'FAL', goodFor: entry.goodFor, badge: entry.badge })),
    { id: 'higgsfield-dop-lite' as FilmingVideoModel, label: DOP_ENTRY.label, provider: 'Higgsfield', goodFor: DOP_ENTRY.goodFor },
], (option) => {
    const id = option.id;
    const imageRequired = id.includes('i2v') || id.includes('reference') || id === 'aurora-fal';
    const textOnly = id.includes('t2v') || id === 'grok-imagine-video';
    const audioRequired = id === 'ltx-audio-to-video' || id === 'aurora-fal';
    return {
        tasks: audioRequired ? ['audio-to-video'] : imageRequired ? ['image-to-video'] : textOnly ? ['text-to-video'] : ['text-to-video', 'image-to-video'],
        inputs: {
            prompt: true,
            ...(!textOnly ? { image: imageRequired ? 'required' as const : 'optional' as const } : {}),
            ...(audioRequired ? { audio: 'required' as const } : {}),
        },
        availability: id === 'auto'
            ? { kind: 'built-in-routing' as const }
            : id === 'custom-video'
                ? { kind: 'custom-configuration' as const, providerSetting: option.provider }
                : option.provider === 'Local'
                    ? { kind: 'local-setup' as const, providerSetting: option.provider }
                    : { kind: 'provider-configuration' as const, providerSetting: hubServiceFor(option.provider) },
    };
});

// The pickers also offer the models of the user's own endpoints. Auto never picks one, so they are kept out of the
// catalogs above and added here.
export const referenceModelOptions = (): typeof REFERENCE_MODEL_OPTIONS => [...REFERENCE_MODEL_OPTIONS, ...endpointOptions('image')];
export const filmingModelOptions = (): typeof FILMING_VIDEO_MODEL_OPTIONS => [...FILMING_VIDEO_MODEL_OPTIONS, ...endpointOptions('video')];
export const referenceModelName = (id: string): string => (REFERENCE_MODEL_LABELS as Record<string, string>)[id] || endpointLabel(id, 'image') || id;
export const marketingModelName = (id: string): string => (MARKETING_MODEL_LABELS as Record<string, string>)[id] || endpointLabel(id, 'image') || id;
