import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';

import { getJuzs, getSurahs } from '@/db/quran';
import type { Juz, Surah } from '@/db/types';
import { useQuranQuery } from '@/db/useQuranQuery';
import { formatNumber } from '@/i18n';
import { useSettings } from '@/stores/settings';
import { NumberStar } from '@/ui/Ornament';
import { Row } from '@/ui/Row';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { Text } from '@/ui/Text';

type Tab = 'surahs' | 'juzs';

const openPage = (page: number) => router.push({ pathname: '/mushaf/[page]', params: { page: String(page) } });

export default function IndexScreen() {
  const { t } = useTranslation();
  const language = useSettings((s) => s.language);
  const [tab, setTab] = useState<Tab>('surahs');
  const surahs = useQuranQuery('surahs', getSurahs) ?? [];
  const juzs = useQuranQuery('juzs', getJuzs) ?? [];
  const firstAyahs = useQuranQuery('juz-starts', (db) =>
    db.getAllAsync<{ juz: number; surah: number; ayah: number }>(
      `SELECT j.juz, a.surah, a.ayah FROM juzs j JOIN ayahs a ON a.id = j.first_ayah ORDER BY j.juz`,
      [],
    ),
  );

  const surahRow = ({ item }: { item: Surah }) => (
    <Row
      onPress={() => openPage(item.page_start)}
      leading={<NumberStar n={item.id} />}
      title={language === 'ar' ? item.name_ar : item.name_simple}
      subtitle={`${t(item.revelation_place === 'makkah' ? 'common.makkah' : 'common.madinah')} · ${t('common.ayahs', { count: item.ayah_count })}`}
      trailing={
        <View className="items-end">
          <Text variant="caption">{formatNumber(item.page_start)}</Text>
          {language === 'ar' ? (
            <Text variant="caption" className="text-[11px]">
              {item.name_simple}
            </Text>
          ) : (
            <Text variant="caption" className="text-[11px]">
              {item.name_ar}
            </Text>
          )}
        </View>
      }
      accessibilityLabel={t('common.surah', { name: language === 'ar' ? item.name_ar : item.name_simple })}
    />
  );

  const juzRow = ({ item }: { item: Juz }) => {
    const start = firstAyahs?.find((f) => f.juz === item.juz);
    const surah = surahs.find((s) => s.id === start?.surah);
    return (
      <Row
        onPress={() => openPage(item.page_start)}
        leading={<NumberStar n={item.juz} />}
        title={t('common.juz', { n: item.juz })}
        subtitle={
          surah && start
            ? t('common.ayahRef', { surah: language === 'ar' ? surah.name_ar : surah.name_simple, ayah: start.ayah })
            : undefined
        }
        trailing={<Text variant="caption">{formatNumber(item.page_start)}</Text>}
      />
    );
  };

  return (
    <Screen title={t('tabs.index')} scroll={false}>
      <Segmented<Tab>
        className="mx-6 mb-2 mt-3"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'surahs', label: t('index.surahs') },
          { value: 'juzs', label: t('index.juzs') },
        ]}
      />
      {tab === 'surahs' ? (
        <FlatList className="flex-1" data={surahs} keyExtractor={(s) => String(s.id)} renderItem={surahRow} initialNumToRender={14} />
      ) : (
        <FlatList className="flex-1" data={juzs} keyExtractor={(j) => String(j.juz)} renderItem={juzRow} initialNumToRender={14} />
      )}
    </Screen>
  );
}
