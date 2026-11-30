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
 * `useTranslation` uses this for the language saved in the browser; a page written in one language
 * uses it with its own language (see `LandingFooter`).
 */
export const translate = (lang: Language, key: string): string => {
  const own = translations[lang] as Record<string, string>;
  const english = translations.en as Record<string, string>;
  return own[key] || english[key] || key;
};
