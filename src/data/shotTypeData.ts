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
        prompt: 'close-up shot, detailed facial features, emotional connection, shallow depth of field',
        image: shotPortraitScarf,
    },
    {
        id: 'extreme_closeup',
        label: 'Macro / Extreme Close Up',
        prompt: 'extreme close-up macro shot, iris detail, skin texture, intense focus, abstract composition',
        image: shotMacroEye,
    },
    {
        id: 'medium',
        label: 'Medium Shot',
        prompt: 'medium shot, waist-up framing, narrative context, 35mm lens, street photography style',
        image: shotMediumStreet,
    },
    {
        id: 'full_body',
        label: 'Full Body',
        prompt: 'full body shot, character in environment, wide stance, contextual framing, head to toe visibility',
        image: shotFullBody,
    },
    {
        id: 'ots',
        label: 'Over The Shoulder',
        prompt: 'over the shoulder shot, third person perspective, narrative depth, looking at horizon',
        image: shotMediumBack,
    },
    {
        id: 'wide',
        label: 'Wide Shot',
        prompt: 'wide angle shot, establishing shot, environment focus, cinematic landscape',
        image: shotWide,
    },
    {
        id: 'extreme_wide',
        label: 'Extreme Wide',
        prompt: 'extreme wide shot, epic landscape, tiny human figure for scale, majestic scenery, 14mm lens',
        image: shotExtremeWide,
    },
    {
        id: 'low_angle',
        label: 'Low Angle',
        prompt: 'low angle shot, looking up from below, worm\'s eye view, imposing perspective, dramatic scale',
        image: shotLowAngleClimber, // REPLACED: User's climber image
    },
    {
        id: 'overhead',
        label: 'Overhead',
        prompt: 'overhead shot, top-down view, bird\'s eye view, drone footage style, geometric composition',
        image: shotOverheadStreet, // REPLACED: User's street image
    },
    {
        id: 'b_roll',
        label: 'Detail / B-Roll',
        prompt: 'cinematic b-roll, atmospheric detail, scene setting, moody lighting, textural focus',
        image: shotBRoll,
    },
    {
        id: 'cowboy',
        label: 'Cowboy Shot',
        prompt: 'cowboy shot, mid-thigh up framing, american western composition, confident stance',
        image: shotCowboy,
    },
    {
        id: 'pov',
        label: 'Point of View',
        prompt: 'point of view shot, first person perspective, immersive, handheld camera movement',
        image: shotPov,
    },
    {
        id: 'dutch',
        label: 'Dutch Angle',
        prompt: 'dutch angle shot, tilted horizon, uneasy atmosphere, dynamic composition, psychological tension',
        image: shotDutchAngle,
    },
    {
        id: 'high_angle',
        label: 'High Angle',
        prompt: 'high angle shot, looking down on subject, vulnerability, minimizing perspective',
        image: shotHighAngle,
    },
    {
        id: 'worms_eye',
        label: "Worm's Eye View",
        prompt: "worm's eye view, ground level shot, looking up, imposing scale, dramatic perspective",
        image: shotWormsEye,
    },
    {
        id: 'rack_focus',
        label: 'Rack Focus',
        prompt: 'rack focus shot, shifting focus from foreground to background, cinematic depth, storytelling focus',
        image: shotRackFocus,
    },
    {
        id: 'dolly_zoom',
        label: 'Dolly Zoom',
        prompt: 'dolly zoom effect, vertigo shot, background compression, psychological intensity',
        image: shotDollyZoom,
    },
    {
        id: 'tracking',
        label: 'Tracking Shot',
        prompt: 'tracking shot, following subject movement, smooth camera motion, dynamic energy',
        image: shotTracking,
    },
    {
        id: 'panning',
        label: 'Panning Shot',
        prompt: 'panning shot, horizontal camera movement, revealing environment, sweeping view',
        image: shotPanning,
    },
    {
        id: 'tilt',
        label: 'Tilt Shot',
        prompt: 'tilt shot, vertical camera movement, revealing height or scale, dramatic reveal',
        image: shotTilt,
    },
    {
        id: 'establishing',
        label: 'Establishing Shot',
        prompt: 'establishing shot, ultra wide, setting the scene, context, narrative introduction',
        image: shotEstablishing,
    },
    {
        id: 'medium_closeup',
        label: 'Medium Close-Up',
        prompt: 'medium close-up shot, chest-up framing, face and expression readable, soft background separation',
        image: shotMediumCloseup,
    },
    {
        id: 'big_closeup',
        label: 'Big Close-Up',
        prompt: 'big close-up shot, face fills the frame from forehead to chin, intense emotion, very shallow depth of field',
        image: shotBigCloseup,
    },
    {
        id: 'medium_long',
        label: 'Medium Long Shot',
        prompt: 'medium long shot, knee-up framing, body language and surroundings both visible',
        image: shotMediumLong,
    },
    {
        id: 'two_shot',
        label: 'Two-Shot',
        prompt: 'two-shot, two characters together in one frame, interaction and relationship, both faces readable',
        image: shotTwoShot,
    },
    {
        id: 'group',
        label: 'Group Shot',
        prompt: 'group shot, several characters arranged together in one frame, ensemble composition, everyone visible',
        image: shotGroup,
    },
    {
        id: 'profile',
        label: 'Profile Shot',
        prompt: 'profile shot, camera at the side of the subject, side view of the face, clear outline of forehead, nose and chin',
        image: shotProfile,
    },
    {
        id: 'insert',
        label: 'Insert Shot',
        prompt: 'insert shot, tight cut-in on a key object or action, hands and detail in sharp focus, narrative emphasis',
        image: shotInsert,
    },
    {
        id: 'reaction',
        label: 'Reaction Shot',
        prompt: 'reaction shot, character reacting to something off-screen, expressive face, eyeline directed away from the camera',
        image: shotReaction,
    },
    {
        id: 'environmental_portrait',
        label: 'Environmental Portrait',
        prompt: 'environmental portrait, person shown in their own surroundings, the setting tells their story, balanced figure and context',
        image: shotEnvironmentalPortrait,
    },
    {
        id: 'frame_within_frame',
        label: 'Frame Within Frame',
        prompt: 'frame within frame composition, subject seen through a doorway, window or arch, natural foreground frame',
        image: shotFrameWithinFrame,
    },
    {
        id: 'dirty_single',
        label: 'Dirty Single',
        prompt: 'dirty single shot, one subject framed with a foreground obstruction at the edge of frame, out-of-focus shoulder or object in the near foreground',
        image: shotDirtySingle,
    },
    {
        id: 'knee_level',
        label: 'Knee-Level Camera',
        prompt: 'knee-height camera, low viewpoint looking straight ahead, legs and floor prominent, subject slightly towering',
        image: shotKneeLevel,
    },
    {
        id: 'waist_level',
        label: 'Waist-Level Camera',
        prompt: 'waist-height camera, low-to-mid viewpoint looking straight ahead, torso and hands prominent, slight upward view of the face',
        image: shotWaistLevel,
    }
];
