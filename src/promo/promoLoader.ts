// Promo templates (APP-156, slice B2): turns template files into the list the gallery shows. A file that is wrong is left out and reported with
// its problems; it never takes the other templates down with it.
import { PROMO_CATEGORIES, validatePromoTemplate, type PromoProblem } from './promoSchema.ts';
import type { PromoTemplate, PromoValues } from './promoTypes.ts';

export type RawTemplate = { source: string; data: unknown };
export type TemplateFileProblem = { source: string; problems: PromoProblem[] };
export type LoadedPromoTemplates = { templates: PromoTemplate[]; problems: TemplateFileProblem[] };

/** Checks every file, drops the ones that are wrong or repeat an id, and sorts the rest by category and then name. */
export const loadPromoTemplates = (raws: RawTemplate[]): LoadedPromoTemplates => {
  const templates: PromoTemplate[] = [];
  const problems: TemplateFileProblem[] = [];
  const seen = new Map<string, string>();
  for (const raw of raws) {
    const result = validatePromoTemplate(raw.data);
    if (!result.ok) { problems.push({ source: raw.source, problems: result.problems }); continue; }
    const first = seen.get(result.template.id);
    if (first) { problems.push({ source: raw.source, problems: [{ path: 'id', message: `the id "${result.template.id}" is already used by ${first}` }] }); continue; }
    seen.set(result.template.id, raw.source);
    templates.push(result.template);
  }
  templates.sort((a, b) => PROMO_CATEGORIES.indexOf(a.category) - PROMO_CATEGORIES.indexOf(b.category) || a.name.localeCompare(b.name));
  return { templates, problems };
};

/** What the preview shows before the user has typed anything: each field's example, or nothing. */
export const exampleValues = (template: PromoTemplate): PromoValues => Object.fromEntries(template.fields.map((field) => [field.id, field.example ?? '']));

/** One line per mistake, for a log or a message. */
export const describeProblems = (list: TemplateFileProblem[]): string[] => list.flatMap((file) => file.problems.map((problem) => `${file.source}: ${problem.path ? `${problem.path}: ` : ''}${problem.message}`));
