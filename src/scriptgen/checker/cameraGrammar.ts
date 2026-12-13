// Camera grammar warnings for a generated shot list (audit B-038): the same notes the Filming page shows (opposite moves in a row, a close shot for a
// movement that needs a wide frame, a flipped screen side, two people looking the same way, a jump cut), for the shots of a project folder.
// Warnings only, never errors. Off unless the context asks for it (`cameraGrammar`): the check_project.py answers kept in frozen/ have no such lines.
import { cameraDirectionWarnings, type CameraLintShot } from '../../services/cameraLint.ts';
import { get, type Shot } from './text.ts';

const listOf = (value: string): string[] => value.split(',').map((part) => part.trim()).filter(Boolean);

export const checkCameraGrammar = (shots: Shot[], W: string[]): void => {
  // No shot number: the warnings then name a shot by its own label (S01-02) and the file order decides which shot is later.
  const lint: CameraLintShot[] = shots.map((s) => ({
    id: s.label,
    sceneNumber: s.scene,
    cameraMovementPreset: get(s.fields, 'cameraMovementPreset') || undefined,
    shotTypePresetId: get(s.fields, 'shotTypePresetId') || undefined,
    screenSideId: get(s.fields, 'screenSideId') || undefined,
    eyelinePresetId: get(s.fields, 'eyelinePresetId') || undefined,
    cameraAngle: get(s.fields, 'cameraAngle') || undefined,
    characters: listOf(get(s.fields, 'characters')),
  }));
  for (const warning of cameraDirectionWarnings(lint)) W.push(warning.text);
};
