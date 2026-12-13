/**
 * Emotion to camera: for each feeling, a short camera recipe made only of ids the editor has
 * (a movement preset, a shot type, optionally a lens) and one plain sentence saying why. Offered
 * as a hint, never written over a choice the user made. A camera recipe carries a feeling only
 * weakly: it works best next to the light, the performance and the music.
 *
 * Rules this table keeps (see emotionCamera.test.ts):
 * - every id exists in shotPresetIds.ts;
 * - no two emotions share a movement and shot type together (the source table gave sadness and
 *   triumph the same pullback; here they differ in shot size and move);
 * - no recipe needs a cut or exact focus control (no rack focus, no dolly zoom);
 * - no movement whose live test was marked not followed (see `note` in shotPresetIds.ts) or that
 *   needs a wide frame (`caveat`).
 */
export type EmotionCameraRecipe = {
  /** An id of CAMERA_MOVEMENT_PRESETS. */
  movement: string;
  /** An id of SHOT_TYPE_PRESET_OPTIONS. */
  shotType: string;
  /** An id of LENS_PRESET_OPTIONS, when the lens helps the feeling. */
  lens?: string;
};

export type EmotionCamera = {
  id: string;
  label: string;
  recipe: EmotionCameraRecipe;
  /** One short plain sentence for the shot editor. */
  hint: string;
  /** Other words that mean the same, matched by cameraHintForEmotion. */
  aliases?: string[];
};

const e = (id: string, label: string, movement: string, shotType: string, lens: string | undefined, hint: string, aliases?: string[]): EmotionCamera => ({
  id, label, recipe: lens ? { movement, shotType, lens } : { movement, shotType }, hint, ...(aliases ? { aliases } : {}),
});

export const EMOTION_CAMERA: EmotionCamera[] = [
  e('peace', 'Peace', 'none', 'wide', '35mm', 'Hold the frame still on a quiet wide view and let nothing push the eye.', ['peaceful']),
  e('calm', 'Calm', 'truck-left', 'medium', '50mm', 'Slide the camera slowly sideways at an even pace, as if the room breathes.', ['calming']),
  e('serenity', 'Serenity', 'pedestal-up', 'wide', '28mm', 'Let the camera rise very slowly, as if it floats, over an open and still scene.', ['serene']),
  e('meditation', 'Meditation', 'arc-right', 'medium_closeup', '85mm', 'Circle the still figure slowly and gently; the stillness is in the subject, the motion in the camera.', ['meditative']),
  e('devotion', 'Devotion', 'dolly-in', 'medium_closeup', '50mm', 'Move in slowly toward the face or the sacred object, like a quiet approach.', ['devotional', 'prayer']),
  e('reverence', 'Reverence', 'tilt-up', 'low_angle', '35mm', 'Look up from below and tilt slowly upward, as one looks at something greater than oneself.', ['reverent']),
  e('awe', 'Awe', 'crane-up', 'extreme_wide', '24mm', 'Rise and open the frame to show how large the place is next to the person.', ['awe-inspiring']),
  e('wonder', 'Wonder', 'tilt-reveal', 'wide', '20mm', 'Tilt up to uncover something grand that was out of the first frame.', ['amazement']),
  e('mystery', 'Mystery', 'side-tracking', 'frame_within_frame', '40mm', 'Travel sideways and watch through a doorway, gap or branches so part of the scene stays hidden.', ['mysterious']),
  e('suspense', 'Suspense', 'follow-shot', 'medium_long', '35mm', 'Follow closely behind the subject so the viewer sees only what they see.', ['suspenseful']),
  e('fear', 'Fear', 'handheld', 'medium_closeup', '28mm', 'Keep the camera slightly unsteady and close, as if it shares the fear.', ['afraid', 'scared', 'frightened', 'terrified']),
  e('horror', 'Horror', 'dolly-in', 'wide', '20mm', 'Creep forward slowly through a wide frame toward the thing that should not be there.', ['terror']),
  e('dread', 'Dread', 'zoom-in', 'medium', '50mm', 'A very slow zoom in on a steady frame, so the tension builds without any move to relieve it.', ['dreadful']),
  e('shock', 'Shock', 'snap-zoom', 'closeup', '35mm', 'A sudden quick zoom onto the face at the moment of the surprise.', ['shocked', 'surprise']),
  e('sadness', 'Sadness', 'dolly-out', 'medium_closeup', '85mm', 'Ease slowly away from a close face so the person seems to grow smaller and alone.', ['sad', 'sorrow']),
  e('grief', 'Grief', 'none', 'medium_closeup', '85mm', 'Keep the camera still on the face and let the loss sit in the frame.', ['mourning']),
  e('loneliness', 'Loneliness', 'dolly-out', 'extreme_wide', '28mm', 'Pull back until the person is a small figure in a large empty space.', ['lonely', 'isolation']),
  e('nostalgia', 'Nostalgia', 'truck-right', 'medium', 'vintage-58', 'A soft sideways drift with an older-looking lens, as if remembered rather than seen.', ['nostalgic', 'longing']),
  e('intimacy', 'Intimacy', 'dolly-in', 'closeup', '85mm', 'Come in slowly and close on the face, so the viewer feels let in.', ['intimate']),
  e('love', 'Love', 'orbit', 'two_shot', '50mm', 'Circle slowly around two people so the world seems to narrow to them.', ['romance', 'romantic']),
  e('tenderness', 'Tenderness', 'backward-tracking', 'medium_closeup', '85mm', 'Glide gently backward in front of the person, keeping the face soft and close.', ['tender', 'gentle']),
  e('hope', 'Hope', 'jib-up', 'medium', '35mm', 'Sweep gently upward toward the light, starting on the person.', ['hopeful']),
  e('inspiration', 'Inspiration', 'aerial-rise', 'wide', '24mm', 'Rise steadily above the scene so the frame keeps opening.', ['inspired', 'uplift']),
  e('transformation', 'Transformation', 'orbit-reveal', 'medium', '35mm', 'Circle the subject so the view behind them changes as they change.'),
  e('discovery', 'Discovery', 'dolly-in', 'extreme_closeup', 'macro-100', 'Move slowly in on a small detail as if noticing it for the first time.', ['discover']),
  e('curiosity', 'Curiosity', 'dolly-in', 'medium_long', '50mm', 'Approach slowly and steadily, as if drawn toward something.', ['curious']),
  e('confidence', 'Confidence', 'lead-shot', 'medium', '35mm', 'Travel in front of the walking subject, facing them, with an easy even pace.', ['confident']),
  e('power', 'Power', 'dolly-in', 'low_angle', '28mm', 'Push in from a low angle so the subject looms.', ['powerful', 'strength']),
  e('authority', 'Authority', 'none', 'low_angle', '35mm', 'A locked low camera: the subject does not move for the camera.', ['authoritative']),
  e('heroism', 'Heroism', 'follow-shot', 'low_angle', '24mm', 'Follow from low behind the subject as they move toward the goal.', ['heroic', 'courage', 'bravery']),
  e('victory', 'Victory', 'orbit', 'full_body', '28mm', 'Circle the whole figure at the high point to celebrate the moment.'),
  e('triumph', 'Triumph', 'pull-back-reveal', 'medium', '24mm', 'Pull back from the person to show the crowd, the summit or what they achieved.', ['triumphant']),
  e('urgency', 'Urgency', 'side-tracking', 'full_body', '28mm', 'Keep pace beside a fast-moving subject so the speed is felt.', ['urgent', 'hurry']),
  e('action', 'Action', 'fpv-drone', 'wide', '20mm', 'A fast sweeping flight through the place, for chases and big movement.', ['chase']),
  e('chaos', 'Chaos', 'whip-pan', 'medium', '24mm', 'Whip the camera quickly across the scene so nothing feels settled.', ['chaotic', 'panic']),
  e('anger', 'Anger', 'camera-shake', 'closeup', '35mm', 'Close and shaking, to make the frame feel tense and hot.', ['angry', 'rage', 'fury']),
  e('conflict', 'Conflict', 'arc-left', 'two_shot', '35mm', 'Curve slowly around two people facing each other, keeping both in frame.', ['confrontation']),
  e('tension', 'Tension', 'dolly-in', 'ots', '50mm', 'Creep forward past a shoulder toward the other person, slow and steady.', ['tense']),
  e('relief', 'Relief', 'pedestal-down', 'medium', '50mm', 'Let the camera sink and settle, as if the held breath has been let out.', ['relieved']),
  e('release', 'Release', 'zoom-out', 'wide', '35mm', 'Open the frame slowly and let the space around the person widen.', ['letting go']),
  e('grandeur', 'Grandeur', 'aerial-rise', 'extreme_wide', '20mm', 'Rise high over a vast place to show its scale.', ['epic']),
  e('majesty', 'Majesty', 'arc-left', 'low_angle', '28mm', 'Circle slowly from below so the subject seems tall and noble.', ['majestic']),
  e('sacredness', 'Sacredness', 'dolly-in', 'establishing', '35mm', 'A slow, centred move toward a sacred place, calm and even.', ['sacred', 'holy']),
  e('spiritual-awakening', 'Spiritual Awakening', 'tilt-up', 'extreme_wide', '24mm', 'Tilt slowly up from the ground to the sky or the light, as if rising inwardly.', ['awakening', 'spiritual']),
  e('cosmic-wonder', 'Cosmic Wonder', 'pull-back-reveal', 'extreme_wide', '14mm', 'Pull back and widen until the whole world, or the sky, comes into view.', ['cosmic']),
  e('elegance', 'Elegance', 'truck-right', 'full_body', '50mm', 'A smooth, unhurried slide beside the subject; nothing jerks or stops.', ['elegant', 'grace']),
  e('playfulness', 'Playfulness', 'parallax', 'cowboy', '28mm', 'A light sideways drift where the foreground and background shift against each other.', ['playful']),
  e('celebration', 'Celebration', 'orbit', 'group', '24mm', 'Circle around a group in joy so the energy surrounds the viewer.', ['celebrate', 'joy', 'joyful', 'happy']),
  e('contemplation', 'Contemplation', 'none', 'profile', '50mm', 'Hold still on the side of the face while the person thinks.', ['contemplative', 'reflection', 'thoughtful']),
  e('finality', 'Finality', 'zoom-out', 'extreme_wide', '35mm', 'A very slow zoom out to a wide, still frame that closes the scene.', ['final']),
];

/**
 * How the Creative DNA `emotionalVector` values (restrained, tender, charged, anxious,
 * triumphant) map onto the table: each to the closest single emotion.
 */
export const DNA_EMOTION_VECTOR_TO_EMOTION: Record<string, string> = {
  restrained: 'contemplation',
  tender: 'tenderness',
  charged: 'tension',
  anxious: 'suspense',
  triumphant: 'triumph',
};

const normalize = (text: string): string => text.toLowerCase().replace(/[_-]+/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

type Term = { term: string; emotion: EmotionCamera };

const TERMS: Term[] = EMOTION_CAMERA.flatMap((emotion) =>
  [emotion.id, emotion.label, ...(emotion.aliases ?? [])].map((word) => ({ term: normalize(word), emotion })),
).sort((a, b) => b.term.length - a.term.length);

/** A word right before a feeling that turns it round: "not afraid" is not fear. (The apostrophe of "isn't" is stripped, leaving "t".) */
const NEGATORS = new Set(['not', 'no', 'never', 'without', 'neither', 'nor', 'hardly', 't']);

const termAt = (words: string[], termWords: string[], from: number): boolean => termWords.every((termWord, index) => words[from + index] === termWord);

/** The table entry for an emotion word or phrase, a Creative DNA emotional vector, or text that contains one; `null` when none. */
export const emotionCameraFor = (text: string | null | undefined): EmotionCamera | null => {
  const written = normalize(text ?? '');
  if (!written) return null;
  const vector = DNA_EMOTION_VECTOR_TO_EMOTION[written];
  if (vector) return EMOTION_CAMERA.find((emotion) => emotion.id === vector) ?? null;
  const words = written.split(' ');
  // Whole words only, longest term first: "spiritual awakening" before "awakening".
  // A match right after "not", "no" or "never" is skipped, so "she is not afraid" does not ask for a fearful camera.
  for (const { term, emotion } of TERMS) {
    const termWords = term.split(' ');
    for (let from = 0; from + termWords.length <= words.length; from += 1) {
      if (!termAt(words, termWords, from)) continue;
      if (from > 0 && NEGATORS.has(words[from - 1])) continue;
      return emotion;
    }
  }
  return null;
};

/** The one-sentence camera hint for an emotion, or `null` for a word the table does not know. */
export const cameraHintForEmotion = (text: string | null | undefined): string | null => emotionCameraFor(text)?.hint ?? null;
