/**
 * Eyeline presets (where the subject looks) and screen-side presets (which part of the frame the subject sits in). Plain data with no asset
 * imports, like compositionData. The phrase is added to the picture prompt; image models follow it loosely. Screen side is the side of the
 * FRAME the subject stands on, as the audience sees it; it is the base of the 180-degree and match-the-direction checks in a scene.
 */
export type EyelinePreset = { id: string; label: string; aliases: string[]; prompt: string };

export const EYELINE_PRESETS: EyelinePreset[] = [
  { id: 'direct', label: 'Direct to Camera', aliases: ['to camera', 'at camera', 'looking at the lens', 'breaking the fourth wall', 'fourth wall'], prompt: 'looking straight into the lens' },
  { id: 'off_left', label: 'Off Camera Left', aliases: ['looking left', 'eyeline left', 'frame left eyeline'], prompt: 'eyeline directed off camera to the left' },
  { id: 'off_right', label: 'Off Camera Right', aliases: ['looking right', 'eyeline right', 'frame right eyeline'], prompt: 'eyeline directed off camera to the right' },
  { id: 'up', label: 'Looking Up', aliases: ['upward gaze', 'eyes up', 'gazing up'], prompt: 'eyes raised, looking up and out of frame' },
  { id: 'down', label: 'Looking Down', aliases: ['downcast', 'eyes down', 'lowered gaze'], prompt: 'eyes lowered, looking down' },
  { id: 'away', label: 'Looking Away', aliases: ['avoiding eye contact', 'turned away', 'gazing away'], prompt: 'looking away from the camera, avoiding the lens' },
  { id: 'at_subject', label: 'At Another Character', aliases: ['at other character', 'at scene partner', 'looking at the other', 'exchange of looks'], prompt: 'looking at another character just off camera' },
];

export type ScreenSidePreset = { id: string; label: string; aliases: string[]; prompt: string };

export const SCREEN_SIDE_PRESETS: ScreenSidePreset[] = [
  { id: 'left', label: 'Frame Left', aliases: ['screen left', 'left of frame', 'on the left'], prompt: 'subject on the left side of the frame' },
  { id: 'center', label: 'Frame Center', aliases: ['screen center', 'centre', 'middle', 'center of frame'], prompt: 'subject in the middle of the frame' },
  { id: 'right', label: 'Frame Right', aliases: ['screen right', 'right of frame', 'on the right'], prompt: 'subject on the right side of the frame' },
];
