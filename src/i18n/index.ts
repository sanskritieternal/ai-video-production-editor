import { de } from './de';
import { translate, translations } from './translate';
import type { Language } from './translate';
import { useState, useEffect } from 'react';
import { applyDocumentLanguage } from './documentLanguage';

export type { Language };

// Loose type definition to prevent build errors when keys are added/removed
export type TranslationKey = keyof typeof de | string;

export { translations };

// Simple event bus for language changes
const listeners: ((lang: Language) => void)[] = [];

export const setLanguage = (lang: Language) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('aivideo_lang', lang);
    applyDocumentLanguage(lang);
  }
  listeners.forEach((listener) => listener(lang));
};

export const getLanguage = (): Language => {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('aivideo_lang') as Language;
    if (saved && ['de', 'en', 'fr'].includes(saved)) return saved;
  }
  // Always default to English; the user must explicitly pick another
  // language via the in-app switcher. Browser-locale auto-detection was
  // removed so the app never silently switches away from English.
  return 'en';
};

export const useTranslation = () => {
  const [currentLang, setCurrentLang] = useState<Language>(getLanguage());

  useEffect(() => {
    const handler = (lang: Language) => setCurrentLang(lang);
    listeners.push(handler);
    return () => {
      const index = listeners.indexOf(handler);
      if (index > -1) listeners.splice(index, 1);
    };
  }, []);

  const t = (key: TranslationKey, params?: Record<string, string>): string => translate(currentLang, key, params);

  return { t, lang: currentLang, setLang: setLanguage };
};
