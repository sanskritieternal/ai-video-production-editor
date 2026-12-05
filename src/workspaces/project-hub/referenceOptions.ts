// Option lists for concept references: poses, backgrounds, perspectives, times of day, tags and garment categories.

import type { GarmentCategory } from '../../types';

export type PosePreset = {
    id: string;
    label: string;
    joints: Record<string, { x: number; y: number }>;
    links: Array<[string, string]>;
};

export const POSE_PRESETS: PosePreset[] = [
    {
        id: 'hero-stand',
        label: 'Hero Stand',
        joints: {
            head: { x: 0.5, y: 0.16 },
            neck: { x: 0.5, y: 0.26 },
            hip: { x: 0.5, y: 0.52 },
            lShoulder: { x: 0.42, y: 0.3 },
            rShoulder: { x: 0.58, y: 0.3 },
            lElbow: { x: 0.36, y: 0.42 },
            rElbow: { x: 0.64, y: 0.42 },
            lWrist: { x: 0.32, y: 0.55 },
            rWrist: { x: 0.68, y: 0.55 },
            lKnee: { x: 0.45, y: 0.72 },
            rKnee: { x: 0.55, y: 0.72 },
            lAnkle: { x: 0.43, y: 0.92 },
            rAnkle: { x: 0.57, y: 0.92 },
        },
        links: [
            ['head', 'neck'],
            ['neck', 'lShoulder'],
            ['neck', 'rShoulder'],
            ['lShoulder', 'lElbow'],
            ['lElbow', 'lWrist'],
            ['rShoulder', 'rElbow'],
            ['rElbow', 'rWrist'],
            ['neck', 'hip'],
            ['hip', 'lKnee'],
            ['hip', 'rKnee'],
            ['lKnee', 'lAnkle'],
            ['rKnee', 'rAnkle'],
        ],
    },
    {
        id: 'walk-cycle',
        label: 'Walk Cycle',
        joints: {
            head: { x: 0.5, y: 0.18 },
            neck: { x: 0.5, y: 0.28 },
            hip: { x: 0.5, y: 0.54 },
            lShoulder: { x: 0.42, y: 0.32 },
            rShoulder: { x: 0.58, y: 0.32 },
            lElbow: { x: 0.36, y: 0.46 },
            rElbow: { x: 0.66, y: 0.42 },
            lWrist: { x: 0.32, y: 0.6 },
            rWrist: { x: 0.7, y: 0.52 },
            lKnee: { x: 0.42, y: 0.7 },
            rKnee: { x: 0.6, y: 0.64 },
            lAnkle: { x: 0.34, y: 0.9 },
            rAnkle: { x: 0.66, y: 0.85 },
        },
        links: [
            ['head', 'neck'],
            ['neck', 'lShoulder'],
            ['neck', 'rShoulder'],
            ['lShoulder', 'lElbow'],
            ['lElbow', 'lWrist'],
            ['rShoulder', 'rElbow'],
            ['rElbow', 'rWrist'],
            ['neck', 'hip'],
            ['hip', 'lKnee'],
            ['hip', 'rKnee'],
            ['lKnee', 'lAnkle'],
            ['rKnee', 'rAnkle'],
        ],
    },
    {
        id: 'seated',
        label: 'Seated',
        joints: {
            head: { x: 0.5, y: 0.22 },
            neck: { x: 0.5, y: 0.32 },
            hip: { x: 0.5, y: 0.6 },
            lShoulder: { x: 0.42, y: 0.36 },
            rShoulder: { x: 0.58, y: 0.36 },
            lElbow: { x: 0.36, y: 0.5 },
            rElbow: { x: 0.64, y: 0.5 },
            lWrist: { x: 0.34, y: 0.64 },
            rWrist: { x: 0.66, y: 0.64 },
            lKnee: { x: 0.42, y: 0.72 },
            rKnee: { x: 0.58, y: 0.72 },
            lAnkle: { x: 0.52, y: 0.86 },
            rAnkle: { x: 0.66, y: 0.86 },
        },
        links: [
            ['head', 'neck'],
            ['neck', 'lShoulder'],
            ['neck', 'rShoulder'],
            ['lShoulder', 'lElbow'],
            ['lElbow', 'lWrist'],
            ['rShoulder', 'rElbow'],
            ['rElbow', 'rWrist'],
            ['neck', 'hip'],
            ['hip', 'lKnee'],
            ['hip', 'rKnee'],
            ['lKnee', 'lAnkle'],
            ['rKnee', 'rAnkle'],
        ],
    },
];

export const CHARACTER_BACKGROUND_OPTIONS = [
    { value: 'auto', label: 'Auto', prompt: '' },
    { value: 'white', label: 'White Studio', prompt: 'clean white studio background, seamless backdrop' },
    { value: 'black', label: 'Black Studio', prompt: 'deep black studio background, low spill' },
    { value: 'green', label: 'Green Screen', prompt: 'green screen background, chroma key' },
    { value: 'natural', label: 'Natural Environment', prompt: 'natural background that matches the scene environment' },
];

export const CHARACTER_PERSPECTIVE_OPTIONS = [
    { value: 'auto', label: 'Auto', prompt: '' },
    { value: 'close_up', label: 'Close-up (Face)', prompt: 'tight close-up portrait of face' },
    { value: 'full_body', label: 'Full Body', prompt: 'full body shot, head to toe framing' },
    { value: 'side', label: 'Side Shot', prompt: 'side angle view, 3/4 profile' },
    { value: 'profile_full', label: 'Profile Full Body', prompt: 'full body profile shot' },
    { value: 'back', label: 'Back Shot', prompt: 'back view, rear angle' },
];

export const ENVIRONMENT_TIME_OPTIONS = [
    { value: 'auto', label: 'Auto', prompt: '' },
    { value: 'day', label: 'Day', prompt: 'daytime lighting, sun overhead' },
    { value: 'night', label: 'Night', prompt: 'nighttime lighting, moody shadows' },
    { value: 'sunset', label: 'Sunset', prompt: 'golden hour sunset light' },
    { value: 'sunrise', label: 'Sunrise', prompt: 'soft sunrise light' },
];

export const CONTEXT_TAG_OPTIONS = [
    { value: 'lighting', label: 'Lighting' },
    { value: 'wardrobe', label: 'Wardrobe' },
    { value: 'props', label: 'Props' },
    { value: 'other', label: 'Other' },
];

export const GARMENT_CATEGORY_OPTIONS: Array<{ value: GarmentCategory; label: string; hint: string }> = [
    { value: 'top', label: 'Top', hint: 'shirt, blouse, hoodie, sweater' },
    { value: 'bottom', label: 'Bottom', hint: 'pants, skirt, shorts' },
    { value: 'shoes', label: 'Shoes', hint: 'sneakers, boots, heels' },
    { value: 'outerwear', label: 'Outerwear', hint: 'jacket, coat, blazer' },
    { value: 'accessory', label: 'Accessory', hint: 'bag, belt, jewelry' },
    { value: 'headwear', label: 'Headwear', hint: 'hat, cap, scarf' },
];

export const getGarmentCategoryLabel = (category: GarmentCategory) =>
    GARMENT_CATEGORY_OPTIONS.find((option) => option.value === category)?.label || category;

export const getOptionPrompt = (options: { value: string; prompt: string }[], value?: string) => {
    return options.find(option => option.value === value)?.prompt || '';
};
