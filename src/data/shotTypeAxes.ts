/**
 * The 34 shot-type ids split into the separate things they stand for (audit B-002).
 *
 * One `shotTypePresetId` mixes sizes (closeup, wide), angles (low_angle, dutch), movements (tracking, tilt), focus (rack_focus)
 * and framing devices (ots, two_shot). The id stays the saved field, so old projects load unchanged and nothing is migrated.
 * This table says, for every id, which size, vertical angle, horizontal angle, framing device, movement and focus it means, so
 * the code that reasons about coverage (the Director's review, the camera lint) reads one place instead of its own lists and
 * word patterns. `null` means the id does not decide that part ("closeup" says nothing about the angle).
 * Plain data, no imports of pictures, so tests run in plain Node. `shotTypeAxes.test.ts` fails when an id has no row.
 */

/** From far to near. `insert` is a cut-in on an object, not a size of a person. */
export type ShotSizeAxis = 'extreme_wide' | 'wide' | 'full' | 'medium_long' | 'medium' | 'medium_close' | 'close' | 'big_close' | 'extreme_close' | 'insert';
export type VerticalAngleAxis = 'low' | 'high' | 'worms_eye' | 'overhead' | 'knee' | 'waist';
/** Where the camera stands around the subject. `behind` is the camera behind a subject's shoulder. */
export type HorizontalAngleAxis = 'profile' | 'behind';
export type FramingDeviceAxis = 'over_shoulder' | 'two_shot' | 'group' | 'frame_within_frame' | 'dirty_single' | 'pov' | 'environmental';
export type MovementAxis = 'tracking' | 'pan' | 'tilt' | 'dolly_zoom';
export type FocusAxis = 'rack';

export type ShotTypeAxes = {
  size: ShotSizeAxis | null;
  verticalAngle: VerticalAngleAxis | null;
  horizontalAngle: HorizontalAngleAxis | null;
  framingDevice: FramingDeviceAxis | null;
  movement: MovementAxis | null;
  focus: FocusAxis | null;
  /** A tilted horizon. It is a roll of the camera, not an angle around the subject, so it has its own place. */
  roll: 'dutch' | null;
};

const row = (part: Partial<ShotTypeAxes>): ShotTypeAxes => ({ size: null, verticalAngle: null, horizontalAngle: null, framingDevice: null, movement: null, focus: null, roll: null, ...part });

/** One row per id of `SHOT_TYPE_PRESET_OPTIONS` (data/shotPresetIds.ts). */
export const SHOT_TYPE_AXES: Readonly<Record<string, ShotTypeAxes>> = {
  closeup: row({ size: 'close' }),
  extreme_closeup: row({ size: 'extreme_close' }),
  medium: row({ size: 'medium' }),
  full_body: row({ size: 'full' }),
  ots: row({ size: 'medium', horizontalAngle: 'behind', framingDevice: 'over_shoulder' }),
  wide: row({ size: 'wide' }),
  extreme_wide: row({ size: 'extreme_wide' }),
  low_angle: row({ verticalAngle: 'low' }),
  overhead: row({ size: 'wide', verticalAngle: 'overhead' }),
  b_roll: row({ size: 'insert' }),
  cowboy: row({ size: 'medium_long' }),
  pov: row({ framingDevice: 'pov' }),
  dutch: row({ roll: 'dutch' }),
  high_angle: row({ verticalAngle: 'high' }),
  worms_eye: row({ verticalAngle: 'worms_eye' }),
  rack_focus: row({ focus: 'rack' }),
  dolly_zoom: row({ movement: 'dolly_zoom' }),
  tracking: row({ movement: 'tracking' }),
  panning: row({ movement: 'pan' }),
  tilt: row({ movement: 'tilt' }),
  establishing: row({ size: 'extreme_wide' }),
  medium_closeup: row({ size: 'medium_close' }),
  big_closeup: row({ size: 'big_close' }),
  medium_long: row({ size: 'medium_long' }),
  two_shot: row({ size: 'medium', framingDevice: 'two_shot' }),
  group: row({ size: 'medium', framingDevice: 'group' }),
  profile: row({ horizontalAngle: 'profile' }),
  insert: row({ size: 'insert' }),
  reaction: row({ size: 'close' }),
  environmental_portrait: row({ size: 'medium', framingDevice: 'environmental' }),
  frame_within_frame: row({ framingDevice: 'frame_within_frame' }),
  dirty_single: row({ size: 'medium_close', framingDevice: 'dirty_single' }),
  knee_level: row({ verticalAngle: 'knee' }),
  waist_level: row({ verticalAngle: 'waist' }),
};

/** The parts of a shot-type id; undefined for an id the app does not have (a name the user typed, a replaced preset). */
export const shotTypeAxes = (id: string | null | undefined): ShotTypeAxes | undefined => SHOT_TYPE_AXES[String(id || '')];

/** The coarse size the coverage review counts in. */
export type CoverageSize = 'wide' | 'medium' | 'close' | 'insert' | 'ots' | 'other';

const COARSE_BY_SIZE: Record<ShotSizeAxis, CoverageSize> = {
  extreme_wide: 'wide', wide: 'wide', full: 'wide', medium_long: 'medium', medium: 'medium',
  medium_close: 'close', close: 'close', big_close: 'close', extreme_close: 'insert', insert: 'insert',
};

/** The size the id fixes, in the coverage review's six words; 'other' when the id leaves the size open (low_angle, tracking ...). */
export const coverageSizeOfId = (id: string | null | undefined): CoverageSize => {
  const axes = shotTypeAxes(id);
  if (!axes) return 'other';
  if (axes.framingDevice === 'over_shoulder') return 'ots';
  return axes.size ? COARSE_BY_SIZE[axes.size] : 'other';
};

/** Sizes that frame a subject closely: the "needs a wide frame" movements (crane down, aerial descent) barely move from them. */
export const isCloseSize = (id: string | null | undefined): boolean => {
  const size = shotTypeAxes(id)?.size;
  return size === 'medium_close' || size === 'close' || size === 'big_close' || size === 'extreme_close' || size === 'insert';
};
