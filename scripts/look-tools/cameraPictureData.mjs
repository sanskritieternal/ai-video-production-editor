// What each missing picture shows (APP-199): 13 shot types and 8 lenses. Every picture is a 16:9 photograph with no text in it.
// Shot type pictures go to src/assets/visuals/shot-<file>.jpg, lens pictures to src/assets/lenses/<file>.jpg.
const BASE = 'cinematic photograph, natural daylight, realistic, no text, no watermark, no captions';

export const SHOT_PICTURES = [
  { id: 'medium_closeup', file: 'medium-closeup', prompt: `medium close-up of a young woman with curly hair in a denim jacket, framed from the chest up, soft blurred city street behind her, ${BASE}` },
  { id: 'big_closeup', file: 'big-closeup', prompt: `big close-up of a young woman face filling the frame from forehead to chin, intense calm expression, very shallow depth of field, ${BASE}` },
  { id: 'medium_long', file: 'medium-long', prompt: `medium long shot of a man in a green jacket framed from the knees up, standing on a quiet street, buildings visible around him, ${BASE}` },
  { id: 'two_shot', file: 'two-shot', prompt: `two-shot of two friends talking, standing close together on a city street, both faces clearly readable, framed from the waist up, ${BASE}` },
  { id: 'group', file: 'group', prompt: `group shot of five people of different ages standing together as an ensemble in a park, everyone visible and arranged in the frame, ${BASE}` },
  { id: 'profile', file: 'profile', prompt: `profile shot of a woman seen from the side, clear outline of forehead, nose and chin, soft window light, plain blurred background, ${BASE}` },
  { id: 'insert', file: 'insert', prompt: `insert shot, tight close-up of a pair of hands turning an old brass key in a wooden door lock, the hands and key in sharp focus, ${BASE}` },
  { id: 'reaction', file: 'reaction', prompt: `reaction shot of an older man with a gray beard and round glasses looking off to the side in surprise, mouth slightly open, eyeline directed away from the camera, medium close-up, ${BASE}` },
  { id: 'environmental_portrait', file: 'environmental-portrait', prompt: `environmental portrait of a baker in his own small bakery, flour on his apron, the shelves and ovens around him tell his story, balanced figure and setting, ${BASE}` },
  { id: 'frame_within_frame', file: 'frame-within-frame', prompt: `frame within frame composition, a woman seen through an old stone archway, the dark arch forms a natural frame around her, ${BASE}` },
  { id: 'dirty_single', file: 'dirty-single', prompt: `dirty single shot of a man talking, the blurred edge of another person shoulder fills the near foreground at the side of the frame, ${BASE}` },
  { id: 'knee_level', file: 'knee-level', prompt: `knee-height camera looking straight ahead along a corridor, a person standing close in front of the lens seen from the legs up, floor prominent, ${BASE}` },
  { id: 'waist_level', file: 'waist-level', prompt: `waist-height camera looking straight ahead, a woman at a kitchen counter seen from the torso up with her hands prominent, her whole face visible and in the frame, slight upward view, ${BASE}` },
];

export const LENS_PICTURES = [
  { id: '20mm', file: '20mm', prompt: `20mm wide lens photograph of a woman standing in a long city street, broad field of view, strong sense of depth, buildings leading away, ${BASE}` },
  { id: '28mm', file: '28mm', prompt: `28mm lens documentary photograph of a woman walking on a city street, wide natural perspective, people and shops around her, full-bleed image with no border or frame, ${BASE}` },
  { id: '40mm', file: '40mm', prompt: `40mm lens photograph of a woman standing on a city street, natural perspective like the human eye, gentle subject emphasis, ${BASE}` },
  { id: '65mm', file: '65mm', prompt: `65mm lens portrait of a woman on a city street, slightly compressed perspective, flattering framing, soft blurred background, ${BASE}` },
  { id: '70mm', file: '70mm', prompt: `70mm lens portrait of a woman on a city street, mild compression, clean subject separation from a softly blurred background, ${BASE}` },
  { id: 'macro-100', file: 'macro-100', prompt: `100mm macro lens photograph of a dewdrop on a green leaf, extreme close focus, razor-thin depth of field, fine surface detail, ${BASE}` },
  { id: '200mm', file: '200mm', prompt: `200mm telephoto lens photograph of a woman on a busy city street, strongly compressed perspective, cars and buildings flattened and stacked behind her, blurred background, ${BASE}` },
  { id: 'fisheye-8', file: 'fisheye-8', prompt: `8mm fisheye lens photograph of a city street with a woman in the middle, extreme barrel distortion, curved building lines, very wide field of view, circular edge distortion, ${BASE}` },
];

export const ALL_PICTURES = [
  ...SHOT_PICTURES.map((p) => ({ ...p, kind: 'shot', out: ['src', 'assets', 'visuals', `shot-${p.file}.jpg`] })),
  ...LENS_PICTURES.map((p) => ({ ...p, kind: 'lens', out: ['src', 'assets', 'lenses', `${p.file}.jpg`] })),
];
