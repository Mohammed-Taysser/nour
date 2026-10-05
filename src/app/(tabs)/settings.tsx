import Constants from 'expo-constants';
import { Check, Minus, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text as RNText, View } from 'react-native';

import { changeLanguage } from '@/i18n/direction';
import { formatPercent } from '@/lib/format';
import { useSettings, type Language, type ThemePreference } from '@/stores/settings';
import { FONTS, PALETTES } from '@/theme/tokens';
import { useColors } from '@/theme/useTheme';
import { IconButton } from '@/ui/Button';
import { Screen, Section } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { Text } from '@/ui/Text';
import { Toggle } from '@/ui/Toggle';

const THEMES: ThemePreference[] = ['system', 'paper', 'sepia', 'night'];

export default function SettingsScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const s = useSettings();

  return (
    <Screen title={t('settings.title')}>
      <Section title={t('settings.appearance')}>
        <View className="flex-row justify-between px-6">
          {THEMES.map((theme) => (
            <ThemeSwatch
              key={theme}
              theme={theme}
              label={t(`settings.themes.${theme}`)}
              selected={s.theme === theme}
              onPress={() => s.set({ theme })}
            />
          ))}
        </View>
      </Section>

      <Section title={t('settings.language')}>
        <View className="px-6">
          <Segmented<Language>
            value={s.language}
            onChange={(language) => language !== s.language && changeLanguage(language)}
            options={[
              { value: 'ar', label: t('settings.languages.ar') },
              { value: 'en', label: t('settings.languages.en') },
            ]}
          />
          <Text variant="caption" className="mt-2">
            {t('settings.languageRestart')}
          </Text>
        </View>
      </Section>

      <Section title={t('settings.reading')}>
        <View className="px-6">
          <Toggle label={t('settings.readerTranslation')} value={s.readerTranslation} onChange={(v) => s.set({ readerTranslation: v })} />
          <Toggle label={t('settings.keepAwake')} value={s.keepAwake} onChange={(v) => s.set({ keepAwake: v })} />
          <View className="min-h-[52px] flex-row items-center justify-between border-b border-line">
            <Text variant="body" className="flex-1">
              {t('settings.readerFontScale')}
            </Text>
            <IconButton
              icon={<Minus size={18} color={colors.ink} />}
              label="−"
              onPress={() => s.set({ readerFontScale: Math.max(0.8, round(s.readerFontScale - 0.1)) })}
            />
            <Text variant="label" className="min-w-[52px] text-center">
              {formatPercent(s.readerFontScale, s.language)}
            </Text>
            <IconButton
              icon={<Plus size={18} color={colors.ink} />}
              label="+"
              onPress={() => s.set({ readerFontScale: Math.min(1.6, round(s.readerFontScale + 0.1)) })}
            />
          </View>
          <RNText
            className="mt-4"
            style={{
              fontFamily: FONTS.quran,
              fontSize: 23 * s.readerFontScale,
              lineHeight: 46 * s.readerFontScale,
              color: colors.ink,
              textAlign: 'center',
            }}>
            بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ
          </RNText>
        </View>
      </Section>

      <Section title={t('settings.about')}>
        <View className="gap-3 px-6">
          <Text variant="body">{t('settings.offline')}</Text>
          <View>
            <Text variant="label">{t('settings.sources')}</Text>
            <Text variant="caption" className="mt-1">
              {t('settings.sourcesHint')}
            </Text>
          </View>
          <Text variant="caption">{t('settings.version', { v: Constants.expoConfig?.version ?? '1.0.0' })}</Text>
        </View>
      </Section>
    </Screen>
  );
}

const round = (n: number) => Math.round(n * 10) / 10;

/** A small page-colored swatch with a line of "ink", so each theme is seen, not described. */
function ThemeSwatch({
  theme,
  label,
  selected,
  onPress,
}: {
  theme: ThemePreference;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const light = PALETTES.paper;
  const dark = PALETTES.night;
  const p = theme === 'system' ? null : PALETTES[theme];
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={label} className="items-center gap-2">
      <View
        className="h-16 w-16 overflow-hidden rounded-2xl"
        style={{ borderWidth: selected ? 2 : 1, borderColor: selected ? colors.accent : colors.line }}>
        {p ? (
          <View className="flex-1 items-center justify-center" style={{ backgroundColor: p.bg }}>
            <RNText style={{ fontFamily: FONTS.quran, fontSize: 20, color: p.ink }}>نور</RNText>
          </View>
        ) : (
          <View className="flex-1 flex-row">
            <View className="flex-1 items-end justify-center" style={{ backgroundColor: light.bg }}>
              <RNText style={{ fontFamily: FONTS.quran, fontSize: 20, color: light.ink, marginEnd: -1 }}>نو</RNText>
            </View>
            <View className="flex-1 items-start justify-center" style={{ backgroundColor: dark.bg }}>
              <RNText style={{ fontFamily: FONTS.quran, fontSize: 20, color: dark.ink }}>ر</RNText>
            </View>
          </View>
        )}
        {selected ? (
          <View className="absolute bottom-1 end-1 h-5 w-5 items-center justify-center rounded-full bg-accent">
            <Check size={12} color={colors.bg} strokeWidth={2.4} />
          </View>
        ) : null}
      </View>
      <Text variant="caption" className={selected ? 'text-accent' : ''}>
        {label}
      </Text>
    </Pressable>
  );
}
