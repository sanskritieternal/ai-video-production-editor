// Camera angle and coverage presets and the angle metadata helpers.

import type { ReferenceItem, AngleMetadata, AnglePresetSelection } from '../../types';

/** Prop views for models without a camera parameter: one call per view. */
export const PROP_VIEW_PRESETS: AnglePresetSelection[] = [
    { id: 'prop-front', label: 'Front', yaw: 0, pitch: 0 },
    { id: 'prop-left', label: 'Left Side', yaw: -90, pitch: 0 },
    { id: 'prop-right', label: 'Right Side', yaw: 90, pitch: 0 },
    { id: 'prop-back', label: 'Back', yaw: 180, pitch: 0 },
    { id: 'prop-top', label: 'Top', yaw: 0, pitch: 45 },
];

export type AnglePreset = AnglePresetSelection;

export const STORYBOARD_ANGLE_PRESETS: AnglePreset[] = [
    { id: 'front', label: 'Front', yaw: 0, pitch: 0 },
    { id: 'side', label: 'Side', yaw: 90, pitch: 0 },
    { id: 'back', label: 'Back', yaw: 180, pitch: 0 },
    { id: 'top', label: 'Top', yaw: 0, pitch: 45 },
    // Camera height in small steps (a tilt, not a real height) and a straight-down view.
    { id: 'above-eye', label: 'Above Eye', yaw: 0, pitch: 10 },
    { id: 'below-eye', label: 'Below Eye', yaw: 0, pitch: -10 },
    { id: 'top-down', label: 'Top-Down 90\u00b0', yaw: 0, pitch: 90 },
];

export const CHARACTER_ANGLE_PRESETS: AnglePreset[] = [
    { id: 'front', label: 'Front', yaw: 0, pitch: 0 },
    { id: 'three-quarter-left', label: '3/4 Left', yaw: -45, pitch: 0 },
    { id: 'three-quarter-right', label: '3/4 Right', yaw: 45, pitch: 0 },
    { id: 'left', label: 'Left Side', yaw: -90, pitch: 0 },
    { id: 'right', label: 'Right Side', yaw: 90, pitch: 0 },
    { id: 'back', label: 'Back', yaw: 180, pitch: 0 },
    { id: 'face-closeup', label: 'Face Close-Up', yaw: 0, pitch: 5 },
    { id: 'top', label: 'Top', yaw: 0, pitch: 45 },
    { id: 'low', label: 'Low Angle', yaw: 0, pitch: -20 },
];

export const DEFAULT_CHARACTER_ANGLE_IDS = new Set(['left', 'right', 'back', 'face-closeup']);

export const ENVIRONMENT_COVERAGE_PRESETS: Array<{
    id: string;
    label: string;
    yaw?: number;
    pitch?: number;
    prompt: string;
}> = [
        { id: 'env-master-wide', label: 'Master Wide', yaw: 0, pitch: 0, prompt: 'master wide overview of the full environment layout' },
        { id: 'env-left-wide', label: 'Left Wide', yaw: -90, pitch: 0, prompt: 'left-side wide view, show left zone architecture and circulation' },
        { id: 'env-right-wide', label: 'Right Wide', yaw: 90, pitch: 0, prompt: 'right-side wide view, show right zone architecture and circulation' },
        { id: 'env-reverse-wide', label: 'Reverse Wide', yaw: 180, pitch: 0, prompt: 'reverse wide view from opposite direction, reveal depth and rear zones' },
        { id: 'env-top-overview', label: 'Top Overview', yaw: 0, pitch: 40, prompt: 'high angle top overview to read spatial organization and pathways' },
    ];

export const ENVIRONMENT_ZONE_SUGGESTIONS = [
    'bar counter',
    'seating area',
    'window area',
    'entrance area',
    'service counter',
    'back room',
    'stage area',
    'stair or hallway',
];

export const buildAngleMetaFromUrls = (urls: string[]): AngleMetadata[] =>
    urls.filter(Boolean).map((url, index) => ({
        id: `angle-${index}`,
        url,
        label: `Angle ${index + 1}`,
    }));

export const buildAngleMetaFromPresets = (angles: AnglePreset[], urls: string[]): AngleMetadata[] =>
    angles.flatMap((angle, index) => {
        const url = urls[index];
        if (!url) return [];
        return [{
            id: angle.id,
            angleId: angle.id,
            label: angle.label,
            yaw: angle.yaw,
            pitch: angle.pitch,
            url,
        }];
    });

export const getReferenceAngleMeta = (reference: ReferenceItem): AngleMetadata[] => {
    if (reference.multiAngleMeta && reference.multiAngleMeta.length > 0) {
        return reference.multiAngleMeta.filter((meta) => Boolean(meta.url));
    }
    const urls = (reference.multiAngleUrls || []).filter(Boolean);
    if (urls.length === 0) return [];
    return buildAngleMetaFromUrls(urls);
};

export const normalizeAngle = (degrees: number) => {
    const normalized = degrees % 360;
    return normalized < 0 ? normalized + 360 : normalized;
};

export const getCameraViewLabel = (yawDegrees: number) => {
    const angle = normalizeAngle(yawDegrees);
    if (angle < 22.5 || angle >= 337.5) return 'front view';
    if (angle < 67.5) return 'front-right three-quarter view';
    if (angle < 112.5) return 'right side view';
    if (angle < 157.5) return 'rear-right three-quarter view';
    if (angle < 202.5) return 'back view';
    if (angle < 247.5) return 'rear-left three-quarter view';
    if (angle < 292.5) return 'left side view';
    return 'front-left three-quarter view';
};

export const formatCameraAngleHintFromAngles = (yaw: number, pitch: number) => {
    const viewLabel = getCameraViewLabel(yaw);
    const pitchLabel = pitch === 0
        ? 'level'
        : `tilt ${pitch > 0 ? 'down' : 'up'} ${Math.abs(Math.round(pitch))}°`;
    return `Camera angle: ${viewLabel}, yaw ${Math.round(yaw)}°, ${pitchLabel}`;
};

export const formatCameraAngleHint = (reference: ReferenceItem) => {
    const yaw = reference.cameraYaw ?? 0;
    const pitch = reference.cameraPitch ?? 0;
    return formatCameraAngleHintFromAngles(yaw, pitch);
};
