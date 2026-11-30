import { de } from './de.ts';
import { en } from './en.ts';
import { fr } from './fr.ts';

export type Language = 'de' | 'en' | 'fr';

export const translations = {
  de,
  en,
  fr,
};

/**
 * The text for `key` in `lang`: English when that language has no text for it, the key itself when
 * neither has (the key then shows on the page, which is how a missing text gets noticed).
 * `{name}` in a text is replaced by `params.name`; a placeholder with no parameter stays as it is.
 * `useTranslation` uses this for the language saved in the browser; a page written in one language
 * uses it with its own language (see `usePageTranslation`).
 */
export const translate = (lang: Language, key: string, params?: Record<string, string>): string => {
  const own = translations[lang] as Record<string, string>;
  const english = translations.en as Record<string, string>;
  const text = own[key] || english[key] || key;
  return params ? text.replace(/\{(\w+)\}/g, (placeholder, name: string) => params[name] ?? placeholder) : text;
};
