import { router } from 'expo-router';
import { BookOpen, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text as RNText, View } from 'react-native';

import { getAyah, getPageInfo, getSurahs } from '@/db/quran';
import { useQuranQuery } from '@/db/useQuranQuery';
import { removeBookmark, useBookmarks, type Bookmark } from '@/features/bookmarks/bookmarks';
import { useKhatmah } from '@/features/khatmah/khatmah';
import { hijriToday } from '@/lib/format';
import { useSettings } from '@/stores/settings';
import { FONTS } from '@/theme/tokens';
import { useColors } from '@/theme/useTheme';
import { Button, IconButton } from '@/ui/Button';
import { Row } from '@/ui/Row';
import { Screen, Section } from '@/ui/Screen';
import { Text } from '@/ui/Text';

const openPage = (page: number, ayahId?: number | null) =>
  router.push({
    pathname: '/mushaf/[page]',
    params: ayahId ? { page: String(page), ayah: String(ayahId) } : { page: String(page) },
  });

export default function Home() {
  const { t } = useTranslation();
  const colors = useColors();
  const language = useSettings((s) => s.language);
  const lastRead = useSettings((s) => s.lastRead);
  const surahs = useQuranQuery('surahs', getSurahs);
  const pageInfo = useQuranQuery(lastRead ? `page-info:${lastRead.page}` : null, (db) => getPageInfo(db, lastRead!.page));
  const { plan, today } = useKhatmah();
  const bookmarks = useBookmarks();
  const surah = surahs?.find((s) => s.id === pageInfo?.surah);
  const hijri = hijriToday(language);

  return (
    <Screen
      title={t('app.name')}
      accessory={hijri ? <Text variant="caption">{hijri}</Text> : undefined}>
      {/* Continue reading */}
      <Pressable
        onPress={() => openPage(lastRead?.page ?? 1)}
        accessibilityRole="button"
        className="mx-6 mt-4 overflow-hidden rounded-3xl bg-accent p-6 active:opacity-90">
        <Text variant="overline" className="text-bg opacity-80">
          {lastRead ? t('home.continue') : t('home.startReading')}
        </Text>
        <RNText
          style={{ fontFamily: FONTS.quran, fontSize: 30, lineHeight: 56, color: colors.bg, textAlign: 'right', writingDirection: 'rtl' }}>
          {`سُورَةُ ${surah?.name_ar ?? 'الفاتحة'}`}
        </RNText>
        <View className="flex-row items-center justify-between">
          <Text variant="label" className="text-bg opacity-85">
            {lastRead && pageInfo
              ? `${t('common.page', { n: lastRead.page })} · ${t('common.juz', { n: pageInfo.juz })}`
              : t('home.startReadingHint')}
          </Text>
          <BookOpen size={20} color={colors.bg} strokeWidth={1.6} />
        </View>
      </Pressable>

      {/* Today's portion */}
      <Section title={t('home.todayWird')}>
        {plan && today && !plan.completed_at ? (
          <Row
            title={t('khatmah.todayRange', { from: today.from_page, to: today.to_page })}
            subtitle={today.done_at ? t('khatmah.doneToday') : t('common.pages', { count: today.to_page - today.from_page + 1 })}
            onPress={() => (today.done_at ? router.push('/khatmah') : openPage(plan.current_page))}
            divider={false}
          />
        ) : (
          <View className="px-6">
            <Text variant="body" className="text-muted">
              {t('home.noPlanHint')}
            </Text>
            <Button
              variant="quiet"
              label={t('home.createPlan')}
              onPress={() => router.push('/khatmah/new')}
              className="mt-4 self-start"
            />
          </View>
        )}
      </Section>

      {/* Bookmarks */}
      <Section title={t('home.bookmarks')}>
        {bookmarks.length === 0 ? (
          <Text variant="body" className="px-6 text-muted">
            {t('home.noBookmarks')}
          </Text>
        ) : (
          bookmarks.slice(0, 12).map((b, i) => (
            <BookmarkRow key={b.id} bookmark={b} last={i === Math.min(bookmarks.length, 12) - 1} language={language} />
          ))
        )}
      </Section>
    </Screen>
  );
}

function BookmarkRow({ bookmark, last, language }: { bookmark: Bookmark; last: boolean; language: 'ar' | 'en' }) {
  const { t } = useTranslation();
  const colors = useColors();
  const surahs = useQuranQuery('surahs', getSurahs);
  const ayah = useQuranQuery(bookmark.ayah_id ? `ayah:${bookmark.ayah_id}` : null, (db) => getAyah(db, bookmark.ayah_id!));
  const info = useQuranQuery(`page-info:${bookmark.page}`, (db) => getPageInfo(db, bookmark.page));
  const surah = surahs?.find((s) => s.id === (ayah?.surah ?? info?.surah));
  const surahName = surah ? (language === 'ar' ? surah.name_ar : surah.name_simple) : '';

  return (
    <Row
      onPress={() => openPage(bookmark.page, bookmark.ayah_id)}
      divider={!last}
      title={
        bookmark.kind === 'ayah' && ayah ? (
          <RNText
            numberOfLines={1}
            style={{ fontFamily: FONTS.quran, fontSize: 19, lineHeight: 36, color: colors.ink, textAlign: 'right', writingDirection: 'rtl' }}>
            {ayah.text_hafs}
          </RNText>
        ) : (
          t('common.page', { n: bookmark.page })
        )
      }
      subtitle={
        bookmark.kind === 'ayah' && ayah
          ? t('common.ayahRef', { surah: surahName, ayah: ayah.ayah })
          : t('common.surah', { name: surahName })
      }
      trailing={
        <IconButton
          icon={<X size={16} color={colors.muted} strokeWidth={1.6} />}
          label={t('common.delete')}
          onPress={() => removeBookmark(bookmark.id)}
        />
      }
    />
  );
}
