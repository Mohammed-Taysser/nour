import { useColorScheme } from 'react-native';

import { useSettings } from '@/stores/settings';

import { PALETTES, type Palette, type ThemeName } from './tokens';

/** The active theme: the user's choice, or paper/night following the system. */
export function useThemeName(): ThemeName {
  const preference = useSettings((s) => s.theme);
  const scheme = useColorScheme();
  if (preference !== 'system') return preference;
  return scheme === 'dark' ? 'night' : 'paper';
}

export function useColors(): Palette {
  return PALETTES[useThemeName()];
}
