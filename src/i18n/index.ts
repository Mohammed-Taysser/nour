import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { toArabicDigits } from '@/lib/arabic/normalize';
import { useSettings, type Language } from '@/stores/settings';

import ar from './locales/ar.json';
import en from './locales/en.json';

export const resources = { ar: { translation: ar }, en: { translation: en } } as const;

const i18n = createInstance();

i18n.use(initReactI18next).init({
  resources,
  lng: useSettings.getState().language,
  fallbackLng: 'ar',
  interpolation: { escapeValue: false },
  returnNull: false,
});

/** {{value, num}} renders Arabic-Indic digits in Arabic. */
i18n.services.formatter?.add('num', (value, lng) => (lng === 'ar' ? toArabicDigits(value) : String(value)));

useSettings.subscribe((state, prev) => {
  if (state.language !== prev.language) i18n.changeLanguage(state.language);
});

/** Formats a number for the current UI language. */
export function formatNumber(n: number, language: Language = useSettings.getState().language) {
  return language === 'ar' ? toArabicDigits(n) : String(n);
}

export default i18n;
