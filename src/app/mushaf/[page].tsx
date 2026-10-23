import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Rows3 } from 'lucide-react-native';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  Platform,
  Pressable,
  useWindowDimensions,
  View,
  type ViewToken,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getMushafPage, getSurahs, PAGE_COUNT } from '@/db/quran';
import { useQuranDb } from '@/db/QuranDb';
import type { Surah } from '@/db/types';
import { prefetchQuranQuery, useQuranQuery } from '@/db/useQuranQuery';
import { togglePageBookmark, usePageBookmarked } from '@/features/bookmarks/bookmarks';
import { MushafPage } from '@/features/mushaf/MushafPage';
import { loadPageFont } from '@/features/mushaf/pageFonts';
import { recordPageVisit } from '@/features/reading/progress';
import { formatNumber } from '@/i18n';
import { isAppRTL } from '@/i18n/direction';
import { useSettings } from '@/stores/settings';
import { toPositiveInt } from '@/lib/params';
import { useColors } from '@/theme/useTheme';
import { IconButton } from '@/ui/Button';
import { goBackOrHome } from '@/ui/MessageScreen';
import { Text } from '@/ui/Text';
import { toast } from '@/ui/Toast';

const PAGES = Array.from({ length: PAGE_COUNT }, (_, i) => i + 1);
const pageKey = (page: number) => `page:${page}`;
const clampPage = (n: number) => Math.min(PAGE_COUNT, Math.max(1, Number.isFinite(n) ? Math.round(n) : 1));

export default function MushafScreen() {
  const params = useLocalSearchParams<{ page: string; ayah?: string }>();
  const initialPage = clampPage(Number(params.page));
  const { t } = useTranslation();
  const db = useQuranDb();
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keepAwake = useSettings((s) => s.keepAwake);
  const surahs = useQuranQuery('surahs', getSurahs) ?? EMPTY;

  const [current, setCurrent] = useState(initialPage);
  const [selected, setSelected] = useState<number | null>(toPositiveInt(params.ayah));
  const [chrome, setChrome] = useState(false);
  const previous = useRef<number | null>(null);
  const listRef = useRef<FlatList<number>>(null);
  const pageHeight = height - insets.top - insets.bottom;

  // Coming back from the ayah sheet clears the highlight.
  const sheetOpen = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (sheetOpen.current) {
        sheetOpen.current = false;
        setSelected(null);
      }
    }, []),
  );

  // Warm fonts and rows around the visible page; save progress once it settles.
  useEffect(() => {
    for (const p of [current, current + 1, current - 1, current + 2, current - 2]) {
      if (p < 1 || p > PAGE_COUNT) continue;
      loadPageFont(p).catch(() => {});
      prefetchQuranQuery(db, pageKey(p), (d) => getMushafPage(d, p));
    }
    const timer = setTimeout(() => {
      const from = previous.current;
      getMushafPage(db, current)
        .then((d) => recordPageVisit(current, d.info.first_ayah, from))
        // Saving progress happens in the background; reading carries on.
        .catch((err) => console.warn(`Could not record the visit to page ${current}`, err));
      previous.current = current;
    }, 700);
    return () => clearTimeout(timer);
  }, [current, db]);

  // FlatList requires these to keep the same identity for its whole lifetime.
  const [viewabilityPairs] = useState(() => [
    {
      viewabilityConfig: { itemVisiblePercentThreshold: 60 },
      onViewableItemsChanged: ({ viewableItems }: { viewableItems: ViewToken<number>[] }) => {
        const first = viewableItems[0]?.item;
        if (first) setCurrent(first);
      },
    },
  ]);

  const onAyahPress = useCallback((ayahId: number) => {
    setSelected(ayahId);
    sheetOpen.current = true;
    Haptics.selectionAsync().catch(() => {});
    router.push({ pathname: '/ayah/[id]', params: { id: String(ayahId) } });
  }, []);

  const onAyahLongPress = useCallback((ayahId: number) => {
    setSelected(ayahId);
    sheetOpen.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push({ pathname: '/share/[id]', params: { id: String(ayahId) } });
  }, []);

  const toggleChrome = useCallback(() => setChrome((v) => !v), []);

  const renderItem = useCallback(
    ({ item }: { item: number }) => (
      <PageItem
        page={item}
        width={width}
        height={pageHeight}
        surahs={surahs}
        selectedAyahId={selected}
        onAyahPress={onAyahPress}
        onAyahLongPress={onAyahLongPress}
        onBackgroundPress={toggleChrome}
      />
    ),
    [width, pageHeight, surahs, selected, onAyahPress, onAyahLongPress, toggleChrome],
  );

  return (
    <View className="flex-1 bg-bg" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      {keepAwake && Platform.OS !== 'web' ? <KeepAwake /> : null}
      <FlatList
        ref={listRef}
        data={PAGES}
        keyExtractor={String}
        renderItem={renderItem}
        extraData={selected}
        horizontal
        pagingEnabled
        // Mushaf pages always turn right-to-left: page 1 on the right. On web,
        // react-native-web mis-scrolls RTL lists, so the list is LTR + inverted.
        inverted={Platform.OS === 'web' || !isAppRTL()}
        style={Platform.OS === 'web' ? { direction: 'ltr' } : undefined}
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={initialPage - 1}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        windowSize={5}
        removeClippedSubviews
        viewabilityConfigCallbackPairs={viewabilityPairs}
      />
      {chrome ? <Chrome page={current} surahs={surahs} colors={colors} insetsTop={insets.top} insetsBottom={insets.bottom} t={t} /> : null}
    </View>
  );
}

const EMPTY: Surah[] = [];

function KeepAwake() {
  useKeepAwake();
  return null;
}

type PageItemProps = {
  page: number;
  width: number;
  height: number;
  surahs: Surah[];
  selectedAyahId: number | null;
  onAyahPress: (id: number) => void;
  onAyahLongPress: (id: number) => void;
  onBackgroundPress: () => void;
};

const PageItem = memo(function PageItem({ page, onBackgroundPress, ...rest }: PageItemProps) {
  const data = useQuranQuery(pageKey(page), (db) => getMushafPage(db, page));
  // Only pass the selection to the page that contains it, so other pages skip re-rendering.
  const onThisPage =
    rest.selectedAyahId !== null && data && rest.selectedAyahId >= data.info.first_ayah && rest.selectedAyahId <= data.info.last_ayah;
  return (
    <Pressable onPress={onBackgroundPress} accessible={false}>
      <MushafPage data={data} page={page} {...rest} selectedAyahId={onThisPage ? rest.selectedAyahId : null} />
    </Pressable>
  );
});

type ChromeProps = {
  page: number;
  surahs: Surah[];
  colors: ReturnType<typeof useColors>;
  insetsTop: number;
  insetsBottom: number;
  t: ReturnType<typeof useTranslation>['t'];
};

/** Reading controls, shown on a tap and hidden on the next one. */
function Chrome({ page, surahs, colors, insetsTop, insetsBottom, t }: ChromeProps) {
  const data = useQuranQuery(pageKey(page), (db) => getMushafPage(db, page));
  const bookmarked = usePageBookmarked(page);
  const surah = useMemo(() => surahs.find((s) => s.id === data?.info.surah), [surahs, data]);
  const Back = isAppRTL() ? ChevronRight : ChevronLeft;

  return (
    <>
      <Animated.View
        entering={FadeIn.duration(150)}
        exiting={FadeOut.duration(150)}
        className="absolute inset-x-0 top-0 flex-row items-center gap-1 border-b border-line bg-surface px-2 pb-1"
        style={{ paddingTop: insetsTop }}>
        <IconButton icon={<Back size={24} color={colors.ink} strokeWidth={1.6} />} label={t('common.close')} onPress={goBackOrHome} />
        <View className="flex-1">
          <Text variant="heading" numberOfLines={1}>
            {surah ? t('common.surah', { name: surah.name_ar }) : ''}
          </Text>
          <Text variant="caption">
            {data ? `${t('common.juz', { n: data.info.juz })} · ${t('common.page', { n: page })}` : ''}
          </Text>
        </View>
        <IconButton
          icon={
            bookmarked ? (
              <BookmarkCheck size={22} color={colors.accent} strokeWidth={1.7} />
            ) : (
              <Bookmark size={22} color={colors.ink} strokeWidth={1.6} />
            )
          }
          label={bookmarked ? t('mushaf.unbookmarkPage') : t('mushaf.bookmarkPage')}
          onPress={() => {
            if (togglePageBookmark(page)) toast(t('mushaf.pageBookmarked'));
            Haptics.selectionAsync().catch(() => {});
          }}
        />
      </Animated.View>
      <Animated.View
        entering={FadeIn.duration(150)}
        exiting={FadeOut.duration(150)}
        className="absolute inset-x-0 bottom-0 flex-row items-center justify-between border-t border-line bg-surface px-4 pt-2"
        style={{ paddingBottom: Math.max(insetsBottom, 10) }}>
        <Text variant="label" className="text-muted">
          {`${formatNumber(page)} / ${formatNumber(PAGE_COUNT)}`}
        </Text>
        <Pressable
          accessibilityRole="button"
          className="min-h-[44px] flex-row items-center gap-2 rounded-full px-3 active:bg-accent-soft"
          onPress={() =>
            data &&
            router.push({
              pathname: '/read/[surah]',
              params: { surah: String(data.info.surah), ayah: String(data.info.first_ayah) },
            })
          }>
          <Rows3 size={20} color={colors.accent} strokeWidth={1.6} />
          <Text variant="label" className="text-accent">
            {t('mushaf.readAsList')}
          </Text>
        </Pressable>
      </Animated.View>
    </>
  );
}
