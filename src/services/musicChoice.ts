// The question asked before the soundtrack is built (plan 70, stage 3): for each shot whose clip may already have the model's music,
// keep that music and skip the cue, or replace it with the cue. One dialog lists them all. Same idea as appDialogs: a store the
// page asks and a host component answers, so nothing blocks the renderer.

import type { MusicConflict } from './musicDetection.ts';

export type MusicChoice = 'keep' | 'replace';
export type MusicChoices = Record<number, MusicChoice>;

export type MusicChoiceQuestion = { id: string; rows: MusicConflict[]; createdAt: number };

let questions: MusicChoiceQuestion[] = [];
const resolvers = new Map<string, (answer: MusicChoices | null) => void>();
const listeners = new Set<(list: MusicChoiceQuestion[]) => void>();
let counter = 0;
const emit = () => listeners.forEach((listener) => listener(questions));

/** Asks which shots keep the model's music. Resolves with a choice per shot, or null when the person cancels. */
export const askMusicChoices = (rows: MusicConflict[]): Promise<MusicChoices | null> => {
  if (rows.length === 0) return Promise.resolve({});
  const id = `music-choice-${Date.now().toString(36)}-${(counter += 1)}`;
  return new Promise((resolve) => {
    resolvers.set(id, resolve);
    questions = [...questions, { id, rows, createdAt: Date.now() }];
    emit();
  });
};

export const answerMusicChoices = (id: string, answer: MusicChoices | null): boolean => {
  const resolve = resolvers.get(id);
  if (!resolve) return false;
  resolvers.delete(id);
  questions = questions.filter((question) => question.id !== id);
  emit();
  resolve(answer);
  return true;
};

export const getMusicChoiceQuestions = (): MusicChoiceQuestion[] => questions;
export const subscribeMusicChoices = (listener: (list: MusicChoiceQuestion[]) => void): (() => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
