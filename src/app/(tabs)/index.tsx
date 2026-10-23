import { router } from 'expo-router';
import { BookOpen } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text as RNText, View } from 'react-native';

import { getPageInfo, getSurahs } from '@/db/quran';
import { useQuranQuery } from '@/db/useQuranQuery';
import { useBookmarks } from '@/features/bookmarks/bookmarks';
import { BookmarkRow } from '@/features/bookmarks/BookmarkRow';
import { useKhatmah } from '@/features/khatmah/khatmah';
import { hijriToday } from '@/lib/format';
import { useSettings } from '@/stores/settings';
import { FONTS } from '@/theme/tokens';
import { useColors } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Row } from '@/ui/Row';
import { Screen, Section } from '@/ui/Screen';
import { Text } from '@/ui/Text';

/** Home shows the newest bookmarks; the rest are on the bookmarks screen. */
const HOME_BOOKMARKS = 12;

const openPage = (page: number, ayahId?: number | null) =>
  router.push({
    pathname: '/mushaf/[page]',
    params: ayahId ? { page: String(page), ayah: String(ayahId) } : { page: String(page) },
  });

export default function Home() {
  const { t } = useTranslation();
  const colors = useColors();
  const language = useSettings((s) => s.language);
  // A plain number, not `lastRead!.page` in a closure: the React Compiler would
  // then treat `lastRead` as never null and crash on a fresh install.
  const lastPage = useSettings((s) => s.lastRead?.page ?? null);
  const surahs = useQuranQuery('surahs', getSurahs);
  const pageInfo = useQuranQuery(lastPage ? `page-info:${lastPage}` : null, (db) => getPageInfo(db, lastPage ?? 1));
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
        onPress={() => openPage(lastPage ?? 1)}
        accessibilityRole="button"
        className="mx-6 mt-4 overflow-hidden rounded-3xl bg-accent p-6 active:opacity-90">
        <Text variant="overline" className="text-bg opacity-80">
          {lastPage ? t('home.continue') : t('home.startReading')}
        </Text>
        <RNText
          style={{ fontFamily: FONTS.quran, fontSize: 30, lineHeight: 56, color: colors.bg, textAlign: 'right', writingDirection: 'rtl' }}>
          {`سُورَةُ ${surah?.name_ar ?? 'الفاتحة'}`}
        </RNText>
        <View className="flex-row items-center justify-between">
          <Text variant="label" className="text-bg opacity-85">
            {lastPage && pageInfo
              ? `${t('common.page', { n: lastPage })} · ${t('common.juz', { n: pageInfo.juz })}`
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
          <>
            {bookmarks.slice(0, HOME_BOOKMARKS).map((b, i) => (
              <BookmarkRow
                key={b.id}
                bookmark={b}
                last={i === Math.min(bookmarks.length, HOME_BOOKMARKS) - 1 && bookmarks.length <= HOME_BOOKMARKS}
                language={language}
              />
            ))}
            {bookmarks.length > HOME_BOOKMARKS ? (
              <Row
                title={<Text variant="label" className="text-accent">{t('home.allBookmarks', { count: bookmarks.length })}</Text>}
                onPress={() => router.push('/bookmarks')}
                divider={false}
              />
            ) : null}
          </>
        )}
      </Section>
    </Screen>
  );
}
