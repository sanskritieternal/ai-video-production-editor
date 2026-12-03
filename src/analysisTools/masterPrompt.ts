/**
 * Video master prompt (plan 38, step 3): the request for each frame, the request that merges the captions into one
 * structured prompt, the reading of the answer, and the look made from it. Pure; the model calls are the caller's.
 *
 * The prompt format is the app's own sectioned one: Subject, Setting, Camera, Lighting, Style, Pacing, and a list of
 * things to avoid. It is a style description: the rules in STYLE_GUARD_RULES go in with every request.
 */
import { STYLE_GUARD_RULES } from './guards.ts';
import { formatClock } from './framePlanner.ts';
import type { WorldbuildingCustomLook } from '../types';

export type FrameCaption = { time: number; text: string };

export const FRAME_CAPTION_INSTRUCTION = (position: number, total: number, time: number): string => [
  `This is frame ${position} of ${total}, taken at ${formatClock(time)} of a video.`,
  'Describe it in 3 to 5 short lines, each starting with its label: Subject, Setting, Camera (shot size, angle, lens look, any sign of movement such as blur), Lighting, Style (colour, grade, texture, medium).',
  ...STYLE_GUARD_RULES,
  'Return only the lines.',
].join(' ');

export const MASTER_LABELS = ['Subject', 'Setting', 'Camera', 'Lighting', 'Style', 'Pacing', 'Avoid'] as const;
export type MasterLabel = typeof MASTER_LABELS[number];
export type MasterPrompt = Record<Lowercase<MasterLabel>, string>;

export const emptyMasterPrompt = (): MasterPrompt => ({ subject: '', setting: '', camera: '', lighting: '', style: '', pacing: '', avoid: '' });

/** The merge request. Three of the frames go with it (first, middle, last) so the model can check its summary against the pictures. */
export const buildMergeInstruction = (captions: ReadonlyArray<FrameCaption>, durationSeconds: number): string => [
  `Below are descriptions of ${captions.length} frames taken at even intervals from a ${formatClock(durationSeconds)} video, in order. Write ONE prompt that would make a new video with the same style and the same kind of content.`,
  'Answer in exactly these seven lines, each starting with its label and a colon, one line each, no markdown:',
  'Subject: who or what the video is about, as types and roles.',
  'Setting: where and when, the kind of place.',
  'Camera: the usual shot sizes, angles, lens look and how the camera moves, judged from how the frames differ.',
  'Lighting: the light and its direction, colour and mood.',
  'Style: colour palette, grade, texture, medium and overall look.',
  `Pacing: how fast it seems to cut and move, judged from ${captions.length} frames over ${formatClock(durationSeconds)}; say plainly that it is a guess from still frames.`,
  'Avoid: three to six things a new video should not show, as a comma-separated list.',
  ...STYLE_GUARD_RULES,
  'The frames:',
  ...captions.map((caption, index) => `Frame ${index + 1} (${formatClock(caption.time)}): ${caption.text.replace(/\s*\n+\s*/g, ' / ')}`),
].join('\n');

const LABEL_LINE = new RegExp(`^\\s*(?:[-*]\\s*)?(?:\\*\\*)?(${MASTER_LABELS.join('|')})(?:\\*\\*)?\\s*[:：]\\s*(?:\\*\\*)?\\s*(.*)$`, 'i');

/** Reads "Subject: …" lines. A label's text may carry on over the lines under it. Throws when no label is found. */
export const parseMasterPrompt = (reply: string): MasterPrompt => {
  const prompt = emptyMasterPrompt();
  let current: keyof MasterPrompt | null = null;
  let found = 0;
  const cleaned = String(reply || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```[a-z]*/gi, '');
  for (const line of cleaned.split(/\r?\n/)) {
    const match = LABEL_LINE.exec(line);
    if (match) {
      current = match[1].toLowerCase() as keyof MasterPrompt;
      prompt[current] = `${prompt[current]} ${match[2]}`.trim();
      found += 1;
    } else if (current && line.trim()) {
      prompt[current] = `${prompt[current]} ${line.trim()}`.trim();
    }
  }
  (Object.keys(prompt) as Array<keyof MasterPrompt>).forEach((key) => { prompt[key] = prompt[key].replace(/\*\*/g, '').replace(/\s{2,}/g, ' ').trim(); });
  if (found === 0 || !(prompt.subject || prompt.setting || prompt.style)) {
    throw new Error('The model answered, but not in the lines this page reads (Subject, Setting, Camera, Lighting, Style, Pacing, Avoid). Try again.');
  }
  return prompt;
};

/** The sectioned text, one labelled line each. */
export const formatMasterPrompt = (prompt: MasterPrompt): string =>
  MASTER_LABELS.filter((label) => prompt[label.toLowerCase() as keyof MasterPrompt]).map((label) => `${label}: ${prompt[label.toLowerCase() as keyof MasterPrompt]}`).join('\n');

/** The same prompt as one paragraph for a model with a single text box. Avoid becomes "No …" at the end. */
export const masterPromptOneLine = (prompt: MasterPrompt): string => {
  const sentence = (text: string) => (text ? `${text.replace(/[.\s]+$/, '')}.` : '');
  const avoid = prompt.avoid ? `Avoid: ${prompt.avoid.replace(/[.\s]+$/, '')}.` : '';
  return [sentence(prompt.subject), sentence(prompt.setting), sentence(prompt.camera), sentence(prompt.lighting), sentence(prompt.style), sentence(prompt.pacing), avoid].filter(Boolean).join(' ');
};

/**
 * A look for the Library from the master prompt: only the camera, light and style lines. The subject and the setting stay out,
 * so the look carries a style and never the content of the video it came from.
 */
export const lookFromMaster = (prompt: MasterPrompt, options: { id: string; label: string; imageUrl?: string }): WorldbuildingCustomLook | null => {
  const style = [prompt.style, prompt.lighting, prompt.camera].map((part) => part.replace(/[.\s]+$/, '')).filter(Boolean).join('. ');
  if (!style) return null;
  const look: WorldbuildingCustomLook = { id: options.id, label: options.label.trim().slice(0, 60) || 'Look from a video', prompt: `${style}.` };
  const avoid = prompt.avoid.replace(/[.\s]+$/, '').trim();
  if (avoid) look.avoid = avoid;
  if (options.imageUrl) look.imageUrl = options.imageUrl;
  return look;
};

export const newLookId = (now = Date.now(), random = Math.random) => `custom:${now.toString(36)}${random().toString(36).slice(2, 6)}`;
