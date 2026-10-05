import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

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
 * Native: synchronous storage so settings (language, theme) are available on
 * the very first render — no flash of the wrong theme or direction.
 * Web: SQLite runs in a worker that is not ready at startup, so use the async
 * API (the root layout waits for hydration).
 */
const storage = createJSONStorage<Omit<SettingsState, 'set'>, unknown>((): StateStorage<unknown> =>
  Platform.OS === 'web'
    ? Storage
    : {
        getItem: (key: string) => Storage.getItemSync(key),
        setItem: (key: string, value: string) => Storage.setItemSync(key, value),
        removeItem: (key: string) => {
          Storage.removeItemSync(key);
        },
      },
);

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
      storage,
      partialize: ({ set: _set, ...rest }) => rest,
    },
  ),
);
