/**
 * Color tokens for JS consumers (Mushaf glyph color, navigation chrome,
 * SVG ornaments, share images). Mirrors the CSS variables in src/global.css,
 * which Uniwind classes use (`bg-bg`, `text-ink`, …). Keep both in sync.
 *
 * Tuned for long reading sessions: never pure white or pure black, warm
 * paper tones, ink with gentle contrast and one muted accent.
 */
export type ThemeName = 'paper' | 'sepia' | 'night';

export type Palette = {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  accentSoft: string;
  gold: string;
};

export const PALETTES: Record<ThemeName, Palette> = {
  paper: {
    bg: '#F7F1E3',
    surface: '#FBF7EE',
    ink: '#2B2620',
    muted: '#7A6F60',
    line: '#E4DAC6',
    accent: '#2F5D50',
    accentSoft: '#2F5D501F',
    gold: '#A8834A',
  },
  sepia: {
    bg: '#EEDFC4',
    surface: '#F4E8D2',
    ink: '#3B2F22',
    muted: '#7D6A52',
    line: '#DCC9A6',
    accent: '#5B4A2E',
    accentSoft: '#5B4A2E1F',
    gold: '#9A7440',
  },
  night: {
    bg: '#14130F',
    surface: '#1C1B16',
    ink: '#D9D1BF',
    muted: '#8F8778',
    line: '#2C2A23',
    accent: '#7FA897',
    accentSoft: '#7FA89724',
    gold: '#B99A62',
  },
};

export const FONTS = {
  ui: 'IBMPlexSansArabic_400Regular',
  uiMedium: 'IBMPlexSansArabic_500Medium',
  uiSemibold: 'IBMPlexSansArabic_600SemiBold',
  quran: 'UthmanicHafs',
} as const;
