/**
 * Keeps the `lang` of the page (<html lang="...">) in step with the language the page shows, so a screen
 * reader speaks it with the right pronunciation and the browser does not offer to translate a page that is
 * already in the visitor's language.
 *
 * Only the page that follows the language switch (landing.html) calls this. The pages written in one
 * language (landing-en, landing-fr, the German legal pages) keep the `lang` of their own HTML even though
 * their footer reads the saved language through `useTranslation`; so `useTranslation` must not call it.
 */
export const applyDocumentLanguage = (lang: string, doc?: { documentElement: { lang: string } }): void => {
  const target = doc ?? (typeof document === 'undefined' ? undefined : document);
  if (!target || !lang) return;
  if (target.documentElement.lang !== lang) target.documentElement.lang = lang;
};
