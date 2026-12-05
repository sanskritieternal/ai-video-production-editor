import shotCloseup from '../assets/visuals/shot-closeup.png';
import shotWide from '../assets/visuals/shot-wide.png';
import shotLowAngle from '../assets/visuals/shot-low-angle.png'; // Keeping as backup or remove if unused
import shotOverhead from '../assets/visuals/shot-overhead.png'; // Keeping as backup or remove if unused
// New User Assets
import shotExtremeWide from '../assets/visuals/shot-extreme-wide.jpg';
import shotMacroEye from '../assets/visuals/shot-macro-eye.jpg';
import shotBRoll from '../assets/visuals/shot-b-roll.jpg';
// import shotWideHiker from '../assets/visuals/shot-wide-hiker.jpg'; // Unused
import shotMediumBack from '../assets/visuals/shot-medium-back.jpg';
import shotFullBody from '../assets/visuals/shot-full-body-hiker.jpg';
import shotPortraitScarf from '../assets/visuals/shot-portrait-scarf.jpg';
import shotMediumStreet from '../assets/visuals/shot-medium-street.jpg';
// Second Batch User Assets
import shotOverheadStreet from '../assets/visuals/shot-overhead-street.jpg';
import shotLowAngleClimber from '../assets/visuals/shot-low-angle-climber.jpg';
import shotCowboy from '../assets/visuals/shot-cowboy.png';
import shotDollyZoom from '../assets/visuals/shot-dolly-zoom.png';
import shotWormsEye from '../assets/visuals/shot-worms-eye.jpg';
import shotDutchAngle from '../assets/visuals/shot-dutch-angle.png';
import shotEstablishing from '../assets/visuals/shot-establishing.png';
// Third Batch User Assets
import shotRackFocus from '../assets/visuals/shot-rack-focus.png';
import shotPanning from '../assets/visuals/shot-panning.png';
import shotTracking from '../assets/visuals/shot-tracking.png';
import shotHighAngle from '../assets/visuals/shot-high-angle.jpg';
import shotPov from '../assets/visuals/shot-pov.png';
import shotTilt from '../assets/visuals/shot-tilt.jpg';
// Pictures of the shot types added later (APP-199)
import shotMediumCloseup from '../assets/visuals/shot-medium-closeup.jpg';
import shotBigCloseup from '../assets/visuals/shot-big-closeup.jpg';
import shotMediumLong from '../assets/visuals/shot-medium-long.jpg';
import shotTwoShot from '../assets/visuals/shot-two-shot.jpg';
import shotGroup from '../assets/visuals/shot-group.jpg';
import shotProfile from '../assets/visuals/shot-profile.jpg';
import shotInsert from '../assets/visuals/shot-insert.jpg';
import shotReaction from '../assets/visuals/shot-reaction.jpg';
import shotEnvironmentalPortrait from '../assets/visuals/shot-environmental-portrait.jpg';
import shotFrameWithinFrame from '../assets/visuals/shot-frame-within-frame.jpg';
import shotDirtySingle from '../assets/visuals/shot-dirty-single.jpg';
import shotKneeLevel from '../assets/visuals/shot-knee-level.jpg';
import shotWaistLevel from '../assets/visuals/shot-waist-level.jpg';
import { SHOT_TYPE_PROMPTS } from './promptPhrases';

export interface ShotTypePreset {
    id: string;
    label: string;
    prompt: string;
    image: string;
}

export const SHOT_TYPE_PRESETS: ShotTypePreset[] = [
    {
        id: 'closeup',
        label: 'Close Up',
        prompt: SHOT_TYPE_PROMPTS["closeup"],
        image: shotPortraitScarf,
    },
    {
        id: 'extreme_closeup',
        label: 'Macro / Extreme Close Up',
        prompt: SHOT_TYPE_PROMPTS["extreme_closeup"],
        image: shotMacroEye,
    },
    {
        id: 'medium',
        label: 'Medium Shot',
        prompt: SHOT_TYPE_PROMPTS["medium"],
        image: shotMediumStreet,
    },
    {
        id: 'full_body',
        label: 'Full Body',
        prompt: SHOT_TYPE_PROMPTS["full_body"],
        image: shotFullBody,
    },
    {
        id: 'ots',
        label: 'Over The Shoulder',
        prompt: SHOT_TYPE_PROMPTS["ots"],
        image: shotMediumBack,
    },
    {
        id: 'wide',
        label: 'Wide Shot',
        prompt: SHOT_TYPE_PROMPTS["wide"],
        image: shotWide,
    },
    {
        id: 'extreme_wide',
        label: 'Extreme Wide',
        prompt: SHOT_TYPE_PROMPTS["extreme_wide"],
        image: shotExtremeWide,
    },
    {
        id: 'low_angle',
        label: 'Low Angle',
        prompt: SHOT_TYPE_PROMPTS["low_angle"],
        image: shotLowAngleClimber, // REPLACED: User's climber image
    },
    {
        id: 'overhead',
        label: 'Overhead',
        prompt: SHOT_TYPE_PROMPTS["overhead"],
        image: shotOverheadStreet, // REPLACED: User's street image
    },
    {
        id: 'b_roll',
        label: 'Detail / B-Roll',
        prompt: SHOT_TYPE_PROMPTS["b_roll"],
        image: shotBRoll,
    },
    {
        id: 'cowboy',
        label: 'Cowboy Shot',
        prompt: SHOT_TYPE_PROMPTS["cowboy"],
        image: shotCowboy,
    },
    {
        id: 'pov',
        label: 'Point of View',
        prompt: SHOT_TYPE_PROMPTS["pov"],
        image: shotPov,
    },
    {
        id: 'dutch',
        label: 'Dutch Angle',
        prompt: SHOT_TYPE_PROMPTS["dutch"],
        image: shotDutchAngle,
    },
    {
        id: 'high_angle',
        label: 'High Angle',
        prompt: SHOT_TYPE_PROMPTS["high_angle"],
        image: shotHighAngle,
    },
    {
        id: 'worms_eye',
        label: "Worm's Eye View",
        prompt: SHOT_TYPE_PROMPTS["worms_eye"],
        image: shotWormsEye,
    },
    {
        id: 'rack_focus',
        label: 'Rack Focus',
        prompt: SHOT_TYPE_PROMPTS["rack_focus"],
        image: shotRackFocus,
    },
    {
        id: 'dolly_zoom',
        label: 'Dolly Zoom',
        prompt: SHOT_TYPE_PROMPTS["dolly_zoom"],
        image: shotDollyZoom,
    },
    {
        id: 'tracking',
        label: 'Tracking Shot',
        prompt: SHOT_TYPE_PROMPTS["tracking"],
        image: shotTracking,
    },
    {
        id: 'panning',
        label: 'Panning Shot',
        prompt: SHOT_TYPE_PROMPTS["panning"],
        image: shotPanning,
    },
    {
        id: 'tilt',
        label: 'Tilt Shot',
        prompt: SHOT_TYPE_PROMPTS["tilt"],
        image: shotTilt,
    },
    {
        id: 'establishing',
        label: 'Establishing Shot',
        prompt: SHOT_TYPE_PROMPTS["establishing"],
        image: shotEstablishing,
    },
    {
        id: 'medium_closeup',
        label: 'Medium Close-Up',
        prompt: SHOT_TYPE_PROMPTS["medium_closeup"],
        image: shotMediumCloseup,
    },
    {
        id: 'big_closeup',
        label: 'Big Close-Up',
        prompt: SHOT_TYPE_PROMPTS["big_closeup"],
        image: shotBigCloseup,
    },
    {
        id: 'medium_long',
        label: 'Medium Long Shot',
        prompt: SHOT_TYPE_PROMPTS["medium_long"],
        image: shotMediumLong,
    },
    {
        id: 'two_shot',
        label: 'Two-Shot',
        prompt: SHOT_TYPE_PROMPTS["two_shot"],
        image: shotTwoShot,
    },
    {
        id: 'group',
        label: 'Group Shot',
        prompt: SHOT_TYPE_PROMPTS["group"],
        image: shotGroup,
    },
    {
        id: 'profile',
        label: 'Profile Shot',
        prompt: SHOT_TYPE_PROMPTS["profile"],
        image: shotProfile,
    },
    {
        id: 'insert',
        label: 'Insert Shot',
        prompt: SHOT_TYPE_PROMPTS["insert"],
        image: shotInsert,
    },
    {
        id: 'reaction',
        label: 'Reaction Shot',
        prompt: SHOT_TYPE_PROMPTS["reaction"],
        image: shotReaction,
    },
    {
        id: 'environmental_portrait',
        label: 'Environmental Portrait',
        prompt: SHOT_TYPE_PROMPTS["environmental_portrait"],
        image: shotEnvironmentalPortrait,
    },
    {
        id: 'frame_within_frame',
        label: 'Frame Within Frame',
        prompt: SHOT_TYPE_PROMPTS["frame_within_frame"],
        image: shotFrameWithinFrame,
    },
    {
        id: 'dirty_single',
        label: 'Dirty Single',
        prompt: SHOT_TYPE_PROMPTS["dirty_single"],
        image: shotDirtySingle,
    },
    {
        id: 'knee_level',
        label: 'Knee-Level Camera',
        prompt: SHOT_TYPE_PROMPTS["knee_level"],
        image: shotKneeLevel,
    },
    {
        id: 'waist_level',
        label: 'Waist-Level Camera',
        prompt: SHOT_TYPE_PROMPTS["waist_level"],
        image: shotWaistLevel,
    }
];
