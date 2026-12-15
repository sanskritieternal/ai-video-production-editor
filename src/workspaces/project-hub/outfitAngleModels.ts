// The models that dress a character and render angles, and how they follow the image model.

/** Models that can dress a character from reference images (outfits and garment pieces). */
export type OutfitImageModel =
    | 'same'
    | 'seedream'
    | 'gemini-flash'
    | 'gemini-pro'
    | 'veo-studio-image'
    | 'nano-banana-2-fal'
    | 'nano-21'
    | 'nano-banana-21-fal'
    | 'seedream-v5-pro-fal-edit'
    | 'seedream-v55-fal-edit'
    | 'gpt-image-2-fal-edit'
    | 'gpt-image-25-flare-fal-edit'
    | 'gpt-image-25-sunburst-fal-edit'
    | 'gpt-image-26-flare-fal-edit'
    | 'gpt-image-26-sunburst-fal-edit'
    | 'flux-3-klein-fal-edit'
    | 'wan-v27-pro-edit-fal'
    | 'nano-banana-2-fal-edit'
    | 'qwen-21-fal-edit'
    | 'flux-3-fal-edit'
    | 'krea-3-fal-edit'
    | 'wan-v27-image-pro-replicate'
    | 'wan-v27-pro-fal'
    | 'firered'
    | 'qwen-max-fal-edit'
    | 'qwen-21-fal'
    | 'machgen-flux2-dev'
    | 'flux-3-klein-local'
    | 'qwen-image-21-local'
    | 'qwen-image-21-turbo-local'
    | 'flux-2-klein-4b-local'
    | 'draw-things'
    /** The project's own image endpoint (for example the hosted VEO Studio images), used as it is when it takes references. */
    | `ep-${string}`;

export const OUTFIT_MODEL_OPTIONS: Array<{ id: OutfitImageModel; label: string; group: 'Cloud' | 'Local' | '' }> = [
    { id: 'veo-studio-image', label: 'VEO Studio Nano Banana Pro', group: 'Local' },
    { id: 'same', label: 'Same as image model', group: '' },
    { id: 'seedream', label: 'Seedream 4.5 (Replicate)', group: 'Cloud' },
    { id: 'seedream-v5-pro-fal-edit', label: 'Seedream 5.0 Pro Edit (FAL)', group: 'Cloud' },
    { id: 'seedream-v55-fal-edit', label: 'Seedream 5.5 Edit (FAL)', group: 'Cloud' },
    { id: 'nano-21', label: 'Nano Banana 2.1 (Gemini)', group: 'Cloud' },
    { id: 'nano-banana-21-fal', label: 'Nano Banana 2.1 Edit (FAL) · up to 14 refs', group: 'Cloud' },
    { id: 'gemini-flash', label: 'Nano Banana 2 (Gemini)', group: 'Cloud' },
    { id: 'gemini-pro', label: 'Gemini 3 Pro Image', group: 'Cloud' },
    { id: 'nano-banana-2-fal', label: 'Nano Banana 2 Edit (FAL)', group: 'Cloud' },
    { id: 'gpt-image-2-fal-edit', label: 'GPT Image 2 Edit (FAL)', group: 'Cloud' },
    { id: 'gpt-image-25-flare-fal-edit', label: 'GPT Image 2.5 Flare Edit (FAL)', group: 'Cloud' },
    { id: 'gpt-image-25-sunburst-fal-edit', label: 'GPT Image 2.5 Sunburst Edit (FAL)', group: 'Cloud' },
    { id: 'gpt-image-26-flare-fal-edit', label: 'GPT Image 2.6 Flare Edit (FAL)', group: 'Cloud' },
    { id: 'gpt-image-26-sunburst-fal-edit', label: 'GPT Image 2.6 Sunburst Edit (FAL)', group: 'Cloud' },
    { id: 'flux-3-klein-fal-edit', label: 'FLUX.3 Klein Edit (FAL) · up to 10 refs', group: 'Cloud' },
    { id: 'wan-v27-pro-edit-fal', label: 'WAN 2.7 Pro Edit (FAL) · up to 4 refs', group: 'Cloud' },
    { id: 'nano-banana-2-fal-edit', label: 'Nano Banana 2 Edit (FAL) · up to 14 refs', group: 'Cloud' },
    { id: 'qwen-21-fal-edit', label: 'Qwen Image 2.1 Edit (FAL) · up to 10 refs', group: 'Cloud' },
    { id: 'flux-3-fal-edit', label: 'FLUX.3 Edit (FAL)', group: 'Cloud' },
    { id: 'krea-3-fal-edit', label: 'Krea 3 Edit (FAL)', group: 'Cloud' },
    { id: 'wan-v27-image-pro-replicate', label: 'WAN 2.7 Image Pro (Replicate)', group: 'Cloud' },
    { id: 'wan-v27-pro-fal', label: 'WAN 2.7 Pro Edit (FAL)', group: 'Cloud' },
    { id: 'firered', label: 'FireRed Edit (Replicate)', group: 'Cloud' },
    { id: 'qwen-max-fal-edit', label: 'Qwen Image Max Edit (FAL)', group: 'Cloud' },
    { id: 'qwen-21-fal', label: 'Qwen Image 2.1 Edit (FAL) · up to 10 refs', group: 'Cloud' },
    { id: 'machgen-flux2-dev', label: 'FLUX.2 dev Edit (MachGen) · up to 4 refs', group: 'Cloud' },
    { id: 'flux-3-klein-local', label: 'FLUX.3 Klein (Local)', group: 'Local' },
    { id: 'qwen-image-21-local', label: 'Qwen Image 2.1 (Local)', group: 'Local' },
    { id: 'qwen-image-21-turbo-local', label: 'Qwen Image 2.1 Turbo (Local)', group: 'Local' },
    { id: 'flux-2-klein-4b-local', label: 'FLUX.2 Klein 4B (Local)', group: 'Local' },
    { id: 'draw-things', label: 'Draw Things (Local, img2img)', group: 'Local' },
];

export const OUTFIT_MODEL_STORAGE_KEY = 'outfit_image_model_v1';

/** Text-to-image models whose edit sibling can dress a character from references. */
export const OUTFIT_EDIT_SIBLINGS: Record<string, Exclude<OutfitImageModel, 'same'>> = {
    'seedream-v5-lite-fal': 'seedream-v5-pro-fal-edit',
    'seedream-v5-pro-fal': 'seedream-v5-pro-fal-edit',
    'flux-3-fal': 'flux-3-fal-edit',
    'krea-3-fal': 'krea-3-fal-edit',
    'gpt-image-2-fal': 'gpt-image-2-fal-edit',
    'qwen-max-fal-t2i': 'qwen-max-fal-edit',
    'flux-3-klein-fal': 'flux-3-klein-fal-edit',
    'gpt-image-25-flare-fal': 'gpt-image-25-flare-fal-edit',
    'gpt-image-25-sunburst-fal': 'gpt-image-25-sunburst-fal-edit',
    'seedream-v55-fal': 'seedream-v55-fal-edit',
    'gpt-image-26-flare-fal': 'gpt-image-26-flare-fal-edit',
    'gpt-image-26-sunburst-fal': 'gpt-image-26-sunburst-fal-edit',
};

export const OUTFIT_FALLBACK_MODEL: Exclude<OutfitImageModel, 'same'> = 'seedream';

/** The reference-capable edit model behind an image model: itself or its edit sibling. */
export const editModelForImageModel = (imageModel: string): Exclude<OutfitImageModel, 'same'> | null => {
    if (imageModel.startsWith('ep-')) return imageModel as Exclude<OutfitImageModel, 'same'>;
    const direct = OUTFIT_MODEL_OPTIONS.find((option) => option.id !== 'same' && option.id === imageModel);
    if (direct) return direct.id as Exclude<OutfitImageModel, 'same'>;
    return OUTFIT_EDIT_SIBLINGS[imageModel] || null;
};

/** The outfit model "Same as image model" stands for: the image model itself, its edit sibling, or Seedream 4.5. */
export const outfitModelForImageModel = (imageModel: string): Exclude<OutfitImageModel, 'same'> =>
    editModelForImageModel(imageModel) || OUTFIT_FALLBACK_MODEL;

/** The model a project endpoint falls back to when it takes no reference pictures: VEO Studio's own endpoint to VEO Studio, else Seedream. */
export const endpointFallbackModel = (endpointId: string): Exclude<OutfitImageModel, 'same'> =>
    endpointId.includes('veo-studio') ? 'veo-studio-image' : OUTFIT_FALLBACK_MODEL;

export const outfitModelLabel = (model: OutfitImageModel) => OUTFIT_MODEL_OPTIONS.find((option) => option.id === model)?.label || model;

/** Models for angles and coverage: the camera-aware Qwen Multi-Angle plus every reference edit model. */
export type AngleImageModel = OutfitImageModel | 'qwen-multiangle';

export const ANGLE_MODEL_OPTIONS: Array<{ id: AngleImageModel; label: string; group: 'Cloud' | 'Local' | '' }> = [
    { id: 'qwen-multiangle', label: 'Qwen Multi-Angle (Replicate) · camera-aware', group: 'Cloud' },
    ...OUTFIT_MODEL_OPTIONS.filter((option) => option.id !== 'same'),
];

export const ANGLE_MODEL_STORAGE_KEY = 'angle_image_model_v1';

export const angleModelForImageModel = (imageModel: string): Exclude<AngleImageModel, 'same'> =>
    imageModel === 'qwen-multiangle' ? 'qwen-multiangle' : editModelForImageModel(imageModel) || 'qwen-multiangle';

export const angleModelLabel = (model: AngleImageModel) => ANGLE_MODEL_OPTIONS.find((option) => option.id === model)?.label || model;
export const isQwenAngleModel = (model: AngleImageModel) => model === 'qwen-multiangle' || model === 'qwen-max-fal-edit';
