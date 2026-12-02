// The templates the app ships: every JSON file in src/promo/templates/, checked when the app starts. A wrong file is left out and named in the console.
import { describeProblems, loadPromoTemplates } from './promoLoader.ts';

const files = import.meta.glob('./templates/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

const loaded = loadPromoTemplates(Object.entries(files).map(([source, data]) => ({ source: source.replace('./templates/', ''), data })));
for (const line of describeProblems(loaded.problems)) console.warn(`[promo templates] ${line}`);

export const PROMO_TEMPLATES = loaded.templates;
export const PROMO_TEMPLATE_PROBLEMS = loaded.problems;
export const getPromoTemplate = (id: string) => PROMO_TEMPLATES.find((template) => template.id === id);
