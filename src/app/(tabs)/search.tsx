import { router } from 'expo-router';
import { ArrowUpRight, Search as SearchIcon, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Keyboard, Pressable, Text as RNText, TextInput, View } from 'react-native';

import { useQuranDb } from '@/db/QuranDb';
import { searchAyahs, type Jump, type SearchHit, type SearchResult } from '@/features/search/searchAyahs';
import { useSettings } from '@/stores/settings';
import { FONTS } from '@/theme/tokens';
import { useColors } from '@/theme/useTheme';
import { NumberStar } from '@/ui/Ornament';
import { Row } from '@/ui/Row';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { toastError } from '@/ui/Toast';

const PAGE_SIZE = 40;
const EXAMPLES = ['الحمد لله', '٢:٢٥٥', 'الكهف', 'جزء ٣٠', 'يا أيها الذين آمنوا', 'mercy'];

const openPage = (page: number, ayahId?: number) =>
  router.push({
    pathname: '/mushaf/[page]',
    params: ayahId ? { page: String(page), ayah: String(ayahId) } : { page: String(page) },
  });

export default function SearchScreen() {
  const { t } = useTranslation();
  const db = useQuranDb();
  const colors = useColors();
  const language = useSettings((s) => s.language);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [result, setResult] = useState<SearchResult | null>(null);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      searchAyahs(db, query, limit)
        .then((r) => alive && setResult(r))
        .catch((err) => {
          if (!alive) return;
          // Drop the previous query's results rather than show them for this one.
          setResult(null);
          toastError(err);
        });
    }, 180);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [db, query, limit]);

  const onChange = (text: string) => {
    setQuery(text);
    setLimit(PAGE_SIZE);
  };

  const empty = !query.trim();
  const r = empty ? null : result;

  const jumpLabel = (j: Jump) => {
    switch (j.kind) {
      case 'ayah':
        return t('search.goToAyah', { ayah: j.ayah, surah: language === 'ar' ? j.nameAr : j.nameSimple });
      case 'surah':
        return t('search.goToSurah', { surah: language === 'ar' ? j.nameAr : j.nameSimple });
      case 'juz':
        return t('search.goToJuz', { n: j.juz });
      case 'page':
        return t('search.goToPage', { n: j.page });
    }
  };

  const header = r ? (
    <View>
      {r.jumps.length ? (
        <View className="mt-2">
          <Text variant="overline" className="mb-1 px-6">
            {t('search.goTo')}
          </Text>
          {r.jumps.map((j, i) => (
            <Row
              key={`${j.kind}-${i}`}
              title={jumpLabel(j)}
              trailing={<ArrowUpRight size={18} color={colors.muted} strokeWidth={1.6} />}
              onPress={() => openPage(j.page, j.kind === 'ayah' ? j.ayahId : undefined)}
            />
          ))}
        </View>
      ) : null}
      {r.surahs.length ? (
        <View className="mt-4">
          <Text variant="overline" className="mb-1 px-6">
            {t('search.surahs')}
          </Text>
          {r.surahs.map((s) => (
            <Row
              key={s.id}
              leading={<NumberStar n={s.id} size={36} />}
              title={language === 'ar' ? s.name_ar : s.name_simple}
              subtitle={language === 'ar' ? s.name_simple : s.name_ar}
              onPress={() => openPage(s.page_start)}
            />
          ))}
        </View>
      ) : null}
      {r.query.kind === 'text' ? (
        <Text variant="overline" className="mb-1 mt-5 px-6">
          {`${t('search.ayahs')} · ${t('search.results', { count: r.total })}`}
        </Text>
      ) : null}
    </View>
  ) : null;

  return (
    <Screen title={t('tabs.search')} scroll={false}>
      <View className="mx-6 mb-2 mt-3 min-h-[48px] flex-row items-center gap-2 rounded-full border border-line bg-surface px-4">
        <SearchIcon size={18} color={colors.muted} strokeWidth={1.7} />
        <TextInput
          value={query}
          onChangeText={onChange}
          placeholder={t('search.placeholder')}
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          className="min-w-0 flex-1 py-3 font-ui text-[16px] text-ink"
          style={{ textAlign: language === 'ar' ? 'right' : 'left' }}
          accessibilityLabel={t('tabs.search')}
        />
        {query ? (
          <Pressable onPress={() => onChange('')} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.close')}>
            <X size={18} color={colors.muted} strokeWidth={1.7} />
          </Pressable>
        ) : null}
      </View>

      {empty ? (
        <View className="px-6 pt-4">
          <Text variant="body" className="text-muted">
            {t('search.hint')}
          </Text>
          <View className="mt-5 flex-row flex-wrap gap-2">
            {EXAMPLES.map((e) => (
              <Pressable
                key={e}
                onPress={() => onChange(e)}
                accessibilityRole="button"
                className="min-h-[40px] justify-center rounded-full border border-line px-4 active:bg-accent-soft">
                <Text variant="label" className="text-accent">
                  {e}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : (
        <FlatList
          className="flex-1"
          data={r?.hits ?? []}
          keyExtractor={(h) => String(h.ayah.id)}
          renderItem={({ item }) => <Hit hit={item} />}
          ListHeaderComponent={header}
          onScrollBeginDrag={Keyboard.dismiss}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            r && r.query.kind === 'text' && !r.surahs.length ? (
              <View className="px-6 pt-6">
                <Text variant="heading">{t('search.noResults')}</Text>
                <Text variant="caption" className="mt-1">
                  {t('search.noResultsHint')}
                </Text>
              </View>
            ) : null
          }
          ListFooterComponent={
            r && r.total > r.hits.length ? (
              <Pressable
                onPress={() => setLimit((l) => l + PAGE_SIZE)}
                accessibilityRole="button"
                className="min-h-[52px] items-center justify-center">
                <Text variant="label" className="text-accent">
                  {t('search.loadMore')}
                </Text>
              </Pressable>
            ) : (
              <View className="h-8" />
            )
          }
        />
      )}
    </Screen>
  );
}

function Hit({ hit }: { hit: SearchHit }) {
  const { t } = useTranslation();
  const colors = useColors();
  const language = useSettings((s) => s.language);
  return (
    <Pressable
      onPress={() => openPage(hit.ayah.page, hit.ayah.id)}
      onLongPress={() => router.push({ pathname: '/ayah/[id]', params: { id: String(hit.ayah.id) } })}
      accessibilityRole="button"
      className="border-b border-line px-6 py-4 active:bg-accent-soft">
      <Text variant="caption">
        {t('common.ayahRef', { surah: language === 'ar' ? hit.surahName : hit.surahNameSimple, ayah: hit.ayah.ayah })}
        {' · '}
        {t('common.page', { n: hit.ayah.page })}
      </Text>
      <RNText
        style={{ fontFamily: FONTS.quran, fontSize: 21, lineHeight: 40, color: colors.ink, textAlign: 'right', writingDirection: 'rtl' }}
        numberOfLines={4}>
        {hit.words.map((w, i) => (
          <RNText
            key={i}
            style={w.hit ? { color: colors.accent, backgroundColor: colors.accentSoft } : undefined}>
            {w.text}
            {i < hit.words.length - 1 ? ' ' : ''}
          </RNText>
        ))}
      </RNText>
      {hit.translation ? (
        <Text variant="body" className="mt-1 text-muted" style={{ textAlign: 'left', writingDirection: 'ltr' }} numberOfLines={3}>
          {hit.translation}
        </Text>
      ) : null}
    </Pressable>
  );
}
