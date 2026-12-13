// For tests that read the Project Hub as text (the hub imports pictures, so node cannot load it). The logic of the hub
// lives in ProjectHubWorkspace.tsx and in the hook / module files next to it (L-19): this returns all of it as one text,
// with the main file first, so a check that looks for a line of the hub finds it wherever the line lives now.
import { readdirSync, readFileSync } from 'node:fs';

const here = new URL('./', import.meta.url);

const isHubLogicFile = (name: string): boolean => /^use[A-Z][A-Za-z]*\.tsx?$/.test(name) || name === 'conceptMatching.ts';

export const hubLogicFileNames = (): string[] => readdirSync(here).filter(isHubLogicFile).sort();

export const readHubSource = (): string => {
  const main = readFileSync(new URL('../ProjectHubWorkspace.tsx', import.meta.url), 'utf8');
  const parts = hubLogicFileNames().map((name) => readFileSync(new URL(name, here), 'utf8'));
  return [main, ...parts].join('\n').replace(/\r\n/g, '\n');
};
