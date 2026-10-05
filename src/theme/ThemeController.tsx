import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Uniwind } from 'uniwind';

import { PALETTES } from './tokens';
import { useThemeName } from './useTheme';

/** Keeps Uniwind's CSS theme, the status bar and the root background in sync. */
export function ThemeController() {
  const name = useThemeName();

  useEffect(() => {
    Uniwind.setTheme(name);
    SystemUI.setBackgroundColorAsync(PALETTES[name].bg).catch(() => {});
  }, [name]);

  return <StatusBar style={name === 'night' ? 'light' : 'dark'} />;
}
