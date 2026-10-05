import { reloadAppAsync } from 'expo';
import { I18nManager, Platform } from 'react-native';

import { useSettings, type Language } from '@/stores/settings';

const isWeb = Platform.OS === 'web';

/**
 * Applies the layout direction for `language`. On native, React Native only
 * picks up a direction change after a reload, so this returns whether one is
 * needed. On web the document's `dir` attribute switches immediately.
 */
export function applyDirection(language: Language): boolean {
  const rtl = language === 'ar';
  if (isWeb) {
    if (typeof document !== 'undefined') {
      document.documentElement.dir = rtl ? 'rtl' : 'ltr';
      document.documentElement.lang = language;
    }
    return false;
  }
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  I18nManager.swapLeftAndRightInRTL(true);
  return I18nManager.isRTL !== rtl;
}

/** Whether the app is currently laid out right-to-left. */
export function isAppRTL(): boolean {
  return isWeb ? useSettings.getState().language === 'ar' : I18nManager.isRTL;
}

/** Switches the UI language and reloads the app when the direction changes. */
export async function changeLanguage(language: Language) {
  useSettings.getState().set({ language });
  if (applyDirection(language)) await reloadAppAsync('Text direction changed');
}
