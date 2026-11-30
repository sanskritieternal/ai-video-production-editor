/**
 * A short block of camera rules for the prompts that WRITE shots (the script generator's shot
 * drafting, the Director, the motion-prompt writer). Plain data, no imports, so tests run in
 * plain Node. Each rule is one the shot writer can follow and the app can honour: the app has
 * one movement preset per shot, one lens preset per shot and no cuts inside a clip.
 */
export const CAMERA_RULES: readonly string[] = [
  'Stay on one side of the 180-degree line inside a scene.',
  'Keep screen direction: a subject travelling left to right keeps travelling left to right in the next shots of the scene.',
  'Do not follow a move with its opposite on the next shot (pan left, then pan right) unless the story turns there.',
  'At most two camera movements in one shot; one is better.',
  'Name one lens or focal length per shot.',
  'A reveal ends on the revealed subject; let the frame settle on it.',
  'Title, chapter and end cards use a locked camera.',
  'Never describe a move that contradicts the chosen movement preset.',
  'Keep movement slow and smooth unless the genre asks for energy.',
  'Do not ask for a cut inside one shot.',
];

/** The rules as one block, numbered, for adding to a prompt. */
export const CAMERA_RULES_BLOCK: string = `Camera rules:\n${CAMERA_RULES.map((rule, index) => `${index + 1}. ${rule}`).join('\n')}`;
