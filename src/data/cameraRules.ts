/**
 * A short block of camera rules for the prompts that WRITE shots (the script generator's shot
 * drafting, the Director, the motion-prompt writer). Plain data, no imports, so tests run in
 * plain Node. Each rule is one the shot writer can follow and the app can honour: the app has
 * one movement preset per shot, one lens preset per shot and no cuts inside a clip.
 *
 * Every rule has a stable id (audit B-009) and says how it is enforced: `deterministic` rules have a validator
 * in services/cameraRuleChecks.ts that runs on the Director's output before it is applied and on a script
 * generator import; `llm-only` rules say why the shot data cannot show a violation. A finding carries the rule id.
 */
export type CameraRuleId =
  | 'axis-180' | 'screen-direction' | 'no-opposite-move' | 'max-two-movements' | 'one-lens'
  | 'reveal-settles' | 'locked-cards' | 'match-preset' | 'slow-smooth' | 'no-cut-inside';

export type CameraRuleDef =
  | { id: CameraRuleId; text: string; check: 'deterministic' }
  | { id: CameraRuleId; text: string; check: 'llm-only'; reason: string };

export const CAMERA_RULE_DEFS: readonly CameraRuleDef[] = [
  { id: 'axis-180', text: 'Stay on one side of the 180-degree line inside a scene.', check: 'deterministic' },
  { id: 'screen-direction', text: 'Keep screen direction: a subject travelling left to right keeps travelling left to right in the next shots of the scene.', check: 'deterministic' },
  { id: 'no-opposite-move', text: 'Do not follow a move with its opposite on the next shot (pan left, then pan right) unless the story turns there.', check: 'deterministic' },
  { id: 'max-two-movements', text: 'At most two camera movements in one shot; one is better.', check: 'deterministic' },
  { id: 'one-lens', text: 'Name one lens or focal length per shot.', check: 'deterministic' },
  { id: 'reveal-settles', text: 'A reveal ends on the revealed subject; let the frame settle on it.', check: 'deterministic' },
  { id: 'locked-cards', text: 'Title, chapter and end cards use a locked camera.', check: 'llm-only', reason: 'Cards have no camera fields of their own; the app writes them with a locked camera, so a writer cannot break it in the data.' },
  { id: 'match-preset', text: 'Never describe a move that contradicts the chosen movement preset.', check: 'deterministic' },
  { id: 'slow-smooth', text: 'Keep movement slow and smooth unless the genre asks for energy.', check: 'llm-only', reason: 'Whether energy is wanted depends on the genre and the story; no shot field says how fast a move should be.' },
  { id: 'no-cut-inside', text: 'Do not ask for a cut inside one shot.', check: 'deterministic' },
];

export const CAMERA_RULES: readonly string[] = CAMERA_RULE_DEFS.map((rule) => rule.text);

/** The rules as one block, numbered, for adding to a prompt. */
export const CAMERA_RULES_BLOCK: string = `Camera rules:\n${CAMERA_RULES.map((rule, index) => `${index + 1}. ${rule}`).join('\n')}`;

// ---- One rule id at plan time and at review time (audit B-028) ----------------------------------------------------------------------
// The storyboard checks (services/cameraLint.ts, cameraRuleChecks.ts) and the review of rendered frames (services/autoCutService.ts, utils/visualContinuity.ts)
// name the same rule with the same id, so a note before filming and a finding after it can be matched.

export type ContinuityRuleId = 'jump-cut' | 'screen-direction' | 'eyeline' | 'axis-180' | 'prop-continuity';

export const CONTINUITY_RULE_LABELS: Readonly<Record<ContinuityRuleId, string>> = {
  'jump-cut': 'Jump cut: the same subject in nearly the same size and angle twice in a row',
  'screen-direction': 'Screen direction: subjects and looks keep their left-right direction across the cut',
  eyeline: 'Eyeline: looks connect between the shots',
  'axis-180': 'The 180-degree line: the camera stays on one side of the axis of action',
  'prop-continuity': 'Props stay in the same place and state',
};

/** The issue types of the frame-pair check (services/autoCutService.ts ContinuityIssue.type) as rule ids. */
export const AUTOCUT_ISSUE_RULE_ID: Readonly<Record<string, ContinuityRuleId>> = {
  jump_cut: 'jump-cut', screen_direction: 'screen-direction', eyeline: 'eyeline', '180_degree': 'axis-180', prop_continuity: 'prop-continuity',
};

/** The categories of the visual continuity review (utils/visualContinuity.ts CONTINUITY_CATEGORIES) that are one of the shared rules. */
export const REVIEW_CATEGORY_RULE_ID: Readonly<Record<string, ContinuityRuleId>> = {
  screen_direction: 'screen-direction', eyeline: 'eyeline', props: 'prop-continuity',
};

/** The shared rule id of a review finding, or undefined when the finding is about something else (identity, wardrobe, lighting ...). */
export const ruleIdOfReviewFinding = (typeOrCategory: string | null | undefined): ContinuityRuleId | undefined => {
  const key = String(typeOrCategory || '');
  return AUTOCUT_ISSUE_RULE_ID[key] ?? REVIEW_CATEGORY_RULE_ID[key];
};
