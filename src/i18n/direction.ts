import { reloadAppAsync } from 'expo';
import { I18nManager } from 'react-native';

import { useSettings, type Language } from '@/stores/settings';

/**
 * Applies the layout direction for `language`. React Native only picks up a
 * direction change after a reload, so this returns whether one is needed.
 */
export function applyDirection(language: Language): boolean {
  const rtl = language === 'ar';
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  I18nManager.swapLeftAndRightInRTL(true);
  return I18nManager.isRTL !== rtl;
}

/** Switches the UI language and reloads the app when the direction changes. */
export async function changeLanguage(language: Language) {
  useSettings.getState().set({ language });
  if (applyDirection(language)) await reloadAppAsync('Text direction changed');
}
