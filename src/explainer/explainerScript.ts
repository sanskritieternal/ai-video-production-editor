// Explainer videos (APP-157, plan 37, step 3): writing the narration from a topic. The model writes plain spoken paragraphs, one for each scene; what comes back
// is cleaned (a model likes to add headings, labels and markdown) so the planner (scenePlan.ts) can cut it into scenes at the blank lines.
import { TRUTHFULNESS_RULE } from '../reel/scriptPrompt.ts';

export const MIN_TOPIC_SCENES = 2;
export const MAX_TOPIC_SCENES = 12;
/** About how many words a scene's paragraph holds (about 12 to 18 seconds of speech). */
export const WORDS_PER_SCENE = 35;

export type TopicScriptInput = { topic: string; language: string; scenes: number; tone?: string };

/** The request for a narration: one paragraph for each scene, plain words to be spoken, only facts that are certain. */
export const buildTopicScriptPrompt = (input: TopicScriptInput): string => {
  const topic = input.topic.trim().replace(/\s+/g, ' ');
  if (!topic) throw new Error('Say what the video is about first.');
  const scenes = Math.max(MIN_TOPIC_SCENES, Math.min(MAX_TOPIC_SCENES, Math.round(input.scenes)));
  return [
    `Write the narration of a short explainer video about: ${topic}`,
    `Write it in ${input.language}${input.tone?.trim() ? `, in a ${input.tone.trim()} tone` : ', in a friendly, clear tone'}, as it will be spoken aloud.`,
    `Write exactly ${scenes} paragraphs, one for each scene, separated by one blank line. Each paragraph is about ${WORDS_PER_SCENE} words (25 to 45) and a complete thought that a simple drawing can show.`,
    'The first paragraph opens with a question or a surprising fact about the topic; the last ends with one short takeaway. Short sentences. Spell out numbers as words.',
    'Plain text only: no headings, no scene labels, no numbering, no bullet points, no markdown, no emoji, no stage directions, no text in brackets.',
    `Truthfulness: ${TRUTHFULNESS_RULE} Explain what is well established; if you are unsure of a detail, leave it out.`,
    'Reply with the narration only, nothing before or after it.',
  ].join('\n');
};

/** A scene label such as "Scene 2:", "Paragraph 3 -", "2." or "Part 4)" at the start of a line. */
const LABEL = /^\s*(?:(?:scene|paragraph|part|section|slide|step)\s*\d+\s*[:.)\-–—]\s*|\d+\s*[.):\-]\s+)/i;

/**
 * The narration as the planner takes it: paragraphs separated by one blank line, with no code fence, heading, label, bullet or markdown mark, and no
 * text in brackets. A reply with nothing left gives an empty string.
 */
export const cleanScriptReply = (reply: string): string => {
  let text = String(reply ?? '').replace(/\r\n/g, '\n').replace(/^\s*```[a-z]*\s*\n?/i, '').replace(/\n?\s*```\s*$/i, '');
  const paragraphs = text.split(/\n\s*\n/).map((block) => block
    .split('\n')
    .map((line) => line.replace(/^\s{0,3}#{1,6}\s+/, '').replace(LABEL, '').replace(/^\s*[-*•]\s+/, '').replace(/[*_`]{1,3}([^*_`]+)[*_`]{1,3}/g, '$1').replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?;:।۔؟])/g, '$1')
    .trim())
    .filter(Boolean);
  // A heading on a line of its own ("Why the sky is blue") is not narration: a short paragraph with no sentence mark that is followed by another is dropped.
  const kept = paragraphs.filter((p, i) => !(i < paragraphs.length - 1 && p.split(' ').length <= 6 && !/[.!?…।۔؟]$/.test(p)));
  return kept.join('\n\n');
};

/** What a script needs before it can be planned, as one plain sentence; empty when it is fine. */
export const scriptProblem = (script: string): string => {
  const words = script.split(/\s+/).filter(Boolean).length;
  if (words === 0) return 'Write or paste the narration first.';
  if (words < 8) return 'The narration is too short to make a video of: write at least a few sentences.';
  if (words > 3000) return 'The narration is very long (over 3,000 words). Cut it, or split it into several videos.';
  return '';
};
