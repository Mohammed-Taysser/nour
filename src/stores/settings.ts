import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ThemeName } from '@/theme/tokens';

export type Language = 'ar' | 'en';
export type ThemePreference = ThemeName | 'system';

export type LastRead = { page: number; ayahId: number | null; at: number };

type SettingsState = {
  language: Language;
  theme: ThemePreference;
  /** Show the English translation under each ayah in the list reader. */
  readerTranslation: boolean;
  /** Font scale for the ayah-by-ayah reader (Mushaf pages always fit the screen). */
  readerFontScale: number;
  keepAwake: boolean;
  lastRead: LastRead | null;
  set: (patch: Partial<Omit<SettingsState, 'set'>>) => void;
};

/**
 * Synchronous storage so settings (language, theme) are available on the very
 * first render — no flash of the wrong theme or direction.
 */
const syncStorage = createJSONStorage(() => ({
  getItem: (key: string) => Storage.getItemSync(key),
  setItem: (key: string, value: string) => Storage.setItemSync(key, value),
  removeItem: (key: string) => {
    Storage.removeItemSync(key);
  },
}));

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      language: 'ar',
      theme: 'system',
      readerTranslation: false,
      readerFontScale: 1,
      keepAwake: true,
      lastRead: null,
      set: (patch) => set(patch),
    }),
    {
      name: 'settings',
      version: 1,
      storage: syncStorage,
      partialize: ({ set: _set, ...rest }) => rest,
    },
  ),
);
