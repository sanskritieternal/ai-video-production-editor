import { useTranslation } from '../i18n';
import { translate } from '../i18n/translate';
import type { Language } from '../i18n/translate';

export type PageTranslate = (key: string, params?: Record<string, string>) => string;

/**
 * The texts of a landing page part. A page written in one language (landing-en, landing-fr, the German legal
 * pages) passes its own `lang` and gets that language; the page with the language switch (landing.html) passes
 * none and gets the language saved in the browser, so it follows the switch.
 */
export const usePageTranslation = (lang?: Language): PageTranslate => {
  const saved = useTranslation();
  return lang ? (key, params) => translate(lang, key, params) : saved.t;
};
