/**
 * The preset id tables the Guide page shows to people who write packages. They are built from the
 * app's own lists (src/data/shotPresetIds.ts), so a new camera, lens, movement, shot type or
 * lighting appears in the Guide with no edit here.
 */
import { CAMERA_MOVEMENT_PRESETS, CAMERA_PRESET_OPTIONS, LENS_PRESET_OPTIONS, LIGHTING_PRESET_OPTIONS, SHOT_TYPE_PRESET_OPTIONS } from '../data/shotPresetIds.ts';

export type GuidePresetTable = {
  field: string;
  title: string;
  note: string;
  rows: Array<{ id: string; label: string }>;
};

export function guidePresetTables(): GuidePresetTable[] {
  return [
    { field: 'cameraPresetId', title: 'Camera', note: 'Optional. auto means no camera hint.', rows: CAMERA_PRESET_OPTIONS },
    { field: 'lensPresetId', title: 'Lens', note: 'Optional. auto means no lens hint.', rows: LENS_PRESET_OPTIONS },
    { field: 'cameraMovementPreset', title: 'Camera movement', note: 'Optional. none means a still camera.', rows: CAMERA_MOVEMENT_PRESETS.map(({ id, label }) => ({ id, label })) },
    { field: 'shotTypePresetId', title: 'Shot type', note: 'Optional. Empty means no hint.', rows: SHOT_TYPE_PRESET_OPTIONS },
    { field: 'lightingPresetId', title: 'Lighting', note: 'Optional. Empty means no hint.', rows: LIGHTING_PRESET_OPTIONS },
  ];
}

/** The same table as markdown, for the Copy button. */
export function presetTableMarkdown(table: GuidePresetTable): string {
  return [`| Label in the app | Write this in \`${table.field}\` |`, '|---|---|', ...table.rows.map((r) => `| ${r.label} | \`${r.id}\` |`)].join('\n');
}
