import { router, useLocalSearchParams } from 'expo-router';
import { Bookmark, BookmarkCheck, Copy, Image as ImageIcon, Share2, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text as RNText, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getAyah, getSurahs, getTafsir, getTranslation } from '@/db/quran';
import { useQuranDb } from '@/db/QuranDb';
import { useQuranQuery } from '@/db/useQuranQuery';
import { toggleAyahBookmark, useAyahBookmarked } from '@/features/bookmarks/bookmarks';
import { buildShareText, copyText, shareText, SINGLE_DEFAULTS } from '@/features/share/actions';
import { useSettings } from '@/stores/settings';
import { FONTS } from '@/theme/tokens';
import { toPositiveInt } from '@/lib/params';
import { useColors } from '@/theme/useTheme';
import { NotFoundScreen } from '@/ui/MessageScreen';
import { Segmented } from '@/ui/Segmented';
import { Text } from '@/ui/Text';
import { toastError } from '@/ui/Toast';

type Tab = 'tafsir' | 'translation';

/** Ayah sheet: the ayah, quick actions, and its tafsir or translation. */
export default function AyahSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ayahId = toPositiveInt(id);
  const { t } = useTranslation();
  const db = useQuranDb();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const language = useSettings((s) => s.language);
  const [tab, setTab] = useState<Tab>(language === 'en' ? 'translation' : 'tafsir');

  const ayah = useQuranQuery(ayahId ? `ayah:${ayahId}` : null, (d) => getAyah(d, ayahId!));
  const surahs = useQuranQuery('surahs', getSurahs);
  const tafsir = useQuranQuery(ayahId ? `tafsir:${ayahId}` : null, (d) => getTafsir(d, ayahId!));
  const translation = useQuranQuery(ayahId ? `translation:${ayahId}` : null, (d) => getTranslation(d, ayahId!));
  const bookmarked = useAyahBookmarked(ayahId ?? 0);
  const surah = surahs?.find((s) => s.id === ayah?.surah);

  if (ayahId === null || ayah === null) return <NotFoundScreen />;
  if (!ayah || !surah) return <View className="flex-1 bg-surface" />;

  const single = { firstId: ayahId, lastId: ayahId, ...SINGLE_DEFAULTS };
  const withText = (action: (text: string) => Promise<void>) => () =>
    buildShareText(db, surah, single).then(action).catch(toastError);
  const actions: { icon: LucideIcon; label: string; active?: boolean; onPress: () => void }[] = [
    { icon: Copy, label: t('ayah.copy'), onPress: withText((text) => copyText(text)) },
    { icon: Share2, label: t('ayah.share'), onPress: withText(shareText) },
    {
      icon: ImageIcon,
      label: t('ayah.image'),
      onPress: () => router.push({ pathname: '/share/[id]', params: { id: String(ayahId), mode: 'image' } }),
    },
    {
      icon: bookmarked ? BookmarkCheck : Bookmark,
      label: bookmarked ? t('ayah.bookmarked') : t('ayah.bookmark'),
      active: bookmarked,
      onPress: () => toggleAyahBookmark(ayahId, ayah.page),
    },
  ];

  const grouped = tafsir && tafsir.first_ayah_id !== tafsir.last_ayah_id;
  const groupFrom = tafsir ? ayah.ayah - (ayahId - tafsir.first_ayah_id) : 0;
  const groupTo = tafsir ? ayah.ayah + (tafsir.last_ayah_id - ayahId) : 0;

  return (
    <ScrollView
      className="flex-1 bg-surface"
      contentContainerClassName="px-6 pt-6"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
      <Text variant="overline">
        {t('common.surah', { name: surah.name_ar })} · {t('common.page', { n: ayah.page })}
      </Text>
      <RNText
        className="mt-3 text-ink"
        style={{ fontFamily: FONTS.quran, fontSize: 24, lineHeight: 46, textAlign: 'right', writingDirection: 'rtl' }}
        selectable>
        {ayah.text_hafs}
      </RNText>

      <View className="mt-5 flex-row justify-between border-y border-line py-2">
        {actions.map(({ icon: Icon, label, onPress, active }) => (
          <Pressable
            key={label}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={label}
            className="min-h-[56px] flex-1 items-center justify-center gap-1 rounded-2xl active:bg-accent-soft">
            <Icon size={21} color={active ? colors.accent : colors.ink} strokeWidth={1.6} />
            <Text variant="caption" className={active ? 'text-accent' : 'text-ink'}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Segmented<Tab>
        className="mt-5"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'tafsir', label: t('ayah.tafsir') },
          { value: 'translation', label: t('ayah.translation') },
        ]}
      />

      {tab === 'tafsir' ? (
        <View className="mt-4">
          {grouped ? (
            <Text variant="caption" className="mb-2">
              {t('ayah.tafsirGroup', { from: groupFrom, to: groupTo })}
            </Text>
          ) : null}
          <Text variant="body" className="text-[16px] leading-[30px]" style={{ writingDirection: 'rtl', textAlign: 'right' }} selectable>
            {tafsir?.text}
          </Text>
        </View>
      ) : (
        <View className="mt-4">
          <Text variant="body" className="text-[16px] leading-[28px]" style={{ writingDirection: 'ltr', textAlign: 'left' }} selectable>
            {translation}
          </Text>
          <Text variant="caption" className="mt-2" style={{ textAlign: 'left' }}>
            — {t('share.translationLabel')}
          </Text>
        </View>
      )}

      <Pressable
        onPress={() => router.push({ pathname: '/share/[id]', params: { id: String(ayahId) } })}
        accessibilityRole="button"
        className="mt-8 min-h-[44px] items-center justify-center">
        <Text variant="label" className="text-accent">
          {t('ayah.more')}
        </Text>
      </Pressable>
    </ScrollView>
  );
}
