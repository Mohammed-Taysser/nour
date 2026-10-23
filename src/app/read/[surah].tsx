import { router, useLocalSearchParams } from 'expo-router';
import { BookOpen, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, Text as RNText, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getSurahAyahs, getSurahs, getTranslations } from '@/db/quran';
import type { Ayah } from '@/db/types';
import { useQuranQuery } from '@/db/useQuranQuery';
import { Basmala, SurahHeader } from '@/features/mushaf/SurahHeader';
import { isAppRTL } from '@/i18n/direction';
import { useSettings } from '@/stores/settings';
import { FONTS } from '@/theme/tokens';
import { toPositiveInt } from '@/lib/params';
import { useColors } from '@/theme/useTheme';
import { IconButton } from '@/ui/Button';
import { goBackOrHome, NotFoundScreen } from '@/ui/MessageScreen';
import { Text } from '@/ui/Text';

/** Ayah-by-ayah reading with optional English translation. */
export default function SurahReader() {
  const params = useLocalSearchParams<{ surah: string; ayah?: string }>();
  const surahId = toPositiveInt(params.surah);
  const targetAyahId = toPositiveInt(params.ayah);
  const { t } = useTranslation();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const showTranslation = useSettings((s) => s.readerTranslation);
  const scale = useSettings((s) => s.readerFontScale);
  const list = useRef<FlatList<Ayah>>(null);

  const surahs = useQuranQuery('surahs', getSurahs);
  const surah = surahs?.find((s) => s.id === surahId);
  const ayahs = useQuranQuery(surahId ? `surah-ayahs:${surahId}` : null, (db) => getSurahAyahs(db, surahId!));
  const translations = useQuranQuery(
    showTranslation && ayahs?.length ? `translations:${surahId}` : null,
    (db) => getTranslations(db, ayahs![0].id, ayahs![ayahs!.length - 1].id),
  );
  const translationById = new Map(translations?.map((r) => [r.ayah_id, r.text]));

  // Bring the requested ayah into view once rows exist.
  const scrolled = useRef(false);
  useEffect(() => {
    if (!ayahs || !targetAyahId || scrolled.current) return;
    const index = ayahs.findIndex((a) => a.id === targetAyahId);
    if (index > 0) {
      scrolled.current = true;
      setTimeout(() => list.current?.scrollToIndex({ index, animated: false, viewPosition: 0.1 }), 50);
    }
  }, [ayahs, targetAyahId]);

  const fontSize = 23 * scale;
  const renderItem = useCallback(
    ({ item }: { item: Ayah }) => (
      <Pressable
        onPress={() => router.push({ pathname: '/ayah/[id]', params: { id: String(item.id) } })}
        className="border-b border-line px-6 py-5 active:bg-accent-soft"
        style={item.id === targetAyahId ? { backgroundColor: colors.accentSoft } : undefined}>
        <RNText
          style={{
            fontFamily: FONTS.quran,
            fontSize,
            lineHeight: fontSize * 2,
            color: colors.ink,
            textAlign: 'right',
            writingDirection: 'rtl',
          }}>
          {item.text_hafs}
        </RNText>
        {showTranslation && translationById.has(item.id) ? (
          <Text variant="body" className="mt-3 text-muted" style={{ textAlign: 'left', writingDirection: 'ltr' }}>
            {`${item.ayah}. ${translationById.get(item.id)}`}
          </Text>
        ) : null}
      </Pressable>
    ),
    // translationById is derived from `translations`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [colors, fontSize, showTranslation, translations, targetAyahId],
  );

  const Back = isAppRTL() ? ChevronRight : ChevronLeft;

  if (surahId === null || (surahs && !surah)) return <NotFoundScreen />;

  return (
    <View className="flex-1 bg-bg" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center gap-1 border-b border-line px-2 pb-1">
        <IconButton icon={<Back size={24} color={colors.ink} strokeWidth={1.6} />} label={t('common.close')} onPress={goBackOrHome} />
        <View className="flex-1">
          <Text variant="heading">{surah ? t('common.surah', { name: surah.name_ar }) : ''}</Text>
          <Text variant="caption">
            {surah ? `${t(surah.revelation_place === 'makkah' ? 'common.makkah' : 'common.madinah')} · ${t('common.ayahs', { count: surah.ayah_count })}` : ''}
          </Text>
        </View>
        {ayahs?.length ? (
          <IconButton
            icon={<BookOpen size={21} color={colors.ink} strokeWidth={1.6} />}
            label={t('tabs.index')}
            onPress={() => router.push({ pathname: '/mushaf/[page]', params: { page: String(ayahs[0].page) } })}
          />
        ) : null}
      </View>
      <FlatList
        ref={list}
        data={ayahs ?? []}
        keyExtractor={(a) => String(a.id)}
        renderItem={renderItem}
        initialNumToRender={12}
        onScrollToIndexFailed={({ index, averageItemLength }) =>
          list.current?.scrollToOffset({ offset: index * averageItemLength, animated: false })
        }
        ListHeaderComponent={
          surah ? (
            <View className="items-center px-6 pb-2 pt-6">
              <SurahHeader name={surah.name_ar} width={320} height={52} fontSize={22} />
              {surah.bismillah_pre ? <Basmala height={56} fontSize={22} /> : null}
            </View>
          ) : null
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      />
    </View>
  );
}
