// The Publishing side of a run: the list of extras for step 6, the target choice for step 7, and the rows the project's
// Publishing tab shows. The YouTube extra itself reaches the project as `storyBible.publishDetails` (step 7 sends the
// YouTube_Metadata file through the package importer), so there is one place for it, saved with the project. Plain functions
// only (they run under node's test runner).

import type { PublishDetails } from '../services/publishDetails.ts';
import { customHasText, customOf, customWanted, hasForm } from './extraBuilder.ts';
import { isYoutubeId } from './extraIds.ts';
import { youtubeHasText, youtubeWanted } from './extras.ts';
import type { ExtraDefinition, Run } from './types.ts';

// ---- step 6: the list of extras ---------------------------------------------------------------------------------------------

export type ExtraListItem = { id: string; name: string; status: 'not asked for' | 'not started' | 'draft' | 'approved' };

/** The extras the app can build: YouTube (built in), then every extra of the Library that has a form (APP-247), each with where it stands in this run. */
export const extrasList = (run: Run, definitions: readonly ExtraDefinition[] = []): ExtraListItem[] => {
  const approved = run.approved.includes(6);
  const written = youtubeHasText(run.extras?.youtube);
  const status: ExtraListItem['status'] = !youtubeWanted(run) ? 'not asked for' : approved && written ? 'approved' : written ? 'draft' : 'not started';
  const wanted = new Set(customWanted(run, definitions).map((definition) => definition.id));
  const customs = definitions.filter((definition) => !isYoutubeId(definition.id) && hasForm(definition)).map((definition): ExtraListItem => {
    const text = customHasText(customOf(run, definition.id));
    return { id: definition.id, name: definition.name, status: !wanted.has(definition.id) ? 'not asked for' : approved && text ? 'approved' : text ? 'draft' : 'not started' };
  });
  return [{ id: 'youtube', name: 'YouTube', status }, ...customs];
};

// ---- step 7: new or update --------------------------------------------------------------------------------------------------

export type ImportTarget = { mode: 'new' | 'update'; label: string; note: string };

/** The package always goes into the open project. If that project is still empty it is the new project; otherwise it is an update. */
export const importTarget = (projectHasContent: boolean): ImportTarget => (projectHasContent
  ? { mode: 'update', label: 'Update the open project', note: 'It already has content. Shots and references are matched by number and name, so pictures already made are kept.' }
  : { mode: 'new', label: 'New project', note: 'The open project is empty, so this fills it. To make a separate project, create one first (Projects), open it, then come back.' });

// ---- the Publishing tab -----------------------------------------------------------------------------------------------------

export type PublishingRow = { id: string; label: string; value: string; /** The value to copy; empty means nothing to copy. */ copy: string; note?: string };

const setting = (details: PublishDetails, key: string): string => {
  const wanted = key.toLowerCase();
  const hit = Object.entries(details.settings).find(([name]) => name.toLowerCase() === wanted);
  return hit ? hit[1].trim() : '';
};

/** True when the project has any publishing text to show. */
export const hasPublishing = (details: PublishDetails | null | undefined): boolean => Boolean(details && (
  details.titles.length || details.description.trim() || details.tags.length || (details.pinnedComment ?? '').trim() || Object.keys(details.settings).length));

/** The fields of the YouTube extra in the order of the mockup, each with what to copy. Empty fields are left out. */
export const publishingRows = (details: PublishDetails): PublishingRow[] => {
  const rows: PublishingRow[] = [];
  const add = (id: string, label: string, value: string | undefined, note?: string, copy?: string) => {
    const text = (value ?? '').trim();
    if (text) rows.push({ id, label, value: text, copy: copy ?? text, ...(note ? { note } : {}) });
  };
  const chosen = details.chosenTitle || details.titles[0] || '';
  if (details.titles.length) details.titles.forEach((title, index) => add(`title-${index + 1}`, `Title ${index + 1}${title === chosen ? ' (recommended)' : ''}`, title));
  else add('title', 'Title', chosen);
  add('reason', 'Why the recommended title', details.titleReason);
  add('description', 'Description', details.description);
  add('tags', 'Tags', details.tags.join(', '));
  add('thumbnail-text', 'Thumbnail text', details.thumbnailText);
  add('thumbnail-prompt', 'Thumbnail picture prompt', details.thumbnailPrompt, details.thumbnailBasedOnShot ? `Based on shot ${details.thumbnailBasedOnShot}` : undefined);
  add('pinned', 'Pinned comment', details.pinnedComment);
  add('language', 'Video language', setting(details, 'videoLanguage'));
  add('category', 'Category', setting(details, 'category'));
  add('kids', 'Made for kids', setting(details, 'madeForKids'), setting(details, 'madeForKidsReason') || undefined);
  add('ai', 'AI disclosure', setting(details, 'aiDisclosure'), setting(details, 'aiDisclosureReason') || undefined);
  const known = new Set(['videolanguage', 'category', 'madeforkids', 'madeforkidsreason', 'aidisclosure', 'aidisclosurereason']);
  Object.entries(details.settings).filter(([name]) => !known.has(name.toLowerCase())).forEach(([name, value]) => add(`setting-${name}`, name, value));
  return rows;
};
