import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import type { MushafPage as PageData } from '@/db/quran';
import type { Surah } from '@/db/types';
import { formatNumber } from '@/i18n';
import { isAppRTL } from '@/i18n/direction';
import { useColors } from '@/theme/useTheme';
import { Button } from '@/ui/Button';

import { pageGeometry } from './layout';
import { pageFontFamily, usePageFont } from './pageFonts';
import { Basmala, SurahHeader } from './SurahHeader';

type Props = {
  data: PageData | undefined;
  page: number;
  surahs: Surah[];
  width: number;
  height: number;
  selectedAyahId: number | null;
  onAyahPress: (ayahId: number) => void;
  onAyahLongPress: (ayahId: number) => void;
};

/**
 * The Mushaf is always laid out right-to-left, whatever the UI language:
 * in an LTR app a plain `row` would put the first word on the left.
 */
const RTL_ROW = Platform.OS === 'web' || isAppRTL() ? 'row' : 'row-reverse';
/** On web the page sets its own direction (its list is LTR, see the reader). */
const PAGE_DIRECTION = Platform.OS === 'web' ? ({ direction: 'rtl' } as const) : null;

export const MushafPage = memo(function MushafPage({
  data,
  page,
  surahs,
  width,
  height,
  selectedAyahId,
  onAyahPress,
  onAyahLongPress,
}: Props) {
  const c = useColors();
  const { t } = useTranslation();
  const font = usePageFont(page);
  const geo = pageGeometry(width, height, data?.info.max_line_em ?? 16);
  const family = pageFontFamily(page);
  const opening = page <= 2;
  const surahName = (id: number | null) => surahs.find((s) => s.id === id)?.name_ar ?? '';
  const pageSurah = data ? surahs.find((s) => s.id === data.info.surah) : undefined;

  return (
    <View style={[{ width, height, alignItems: 'center' }, PAGE_DIRECTION]}>
      {/* Running header, as in print: surah name and juz. */}
      <View
        style={{ width: geo.width, height: geo.headerHeight, flexDirection: RTL_ROW }}
        className="items-center justify-between">
        <Text className="font-ui text-[12px] text-muted" allowFontScaling={false}>
          {pageSurah ? t('common.surah', { name: pageSurah.name_ar }) : ''}
        </Text>
        <Text className="font-ui text-[12px] text-muted" allowFontScaling={false}>
          {data ? t('common.juz', { n: data.info.juz }) : ''}
        </Text>
      </View>

      <View
        style={{
          width: geo.width,
          height: geo.lineHeight * 15,
          justifyContent: opening ? 'center' : 'flex-start',
        }}>
        {font.failed ? (
          <View className="flex-1 items-center justify-center gap-4">
            <Text className="font-ui text-[15px] text-muted">{t('errors.pageFont')}</Text>
            <Button variant="quiet" label={t('errors.retry')} onPress={font.retry} />
          </View>
        ) : null}
        {data && font.ready
          ? data.lines.map((line) => {
              if (line.type === 'surah_name') {
                return (
                  <SurahHeader
                    key={line.line}
                    name={surahName(line.surah)}
                    width={opening ? geo.width * 0.8 : geo.width}
                    height={geo.lineHeight}
                    fontSize={geo.fontSize}
                  />
                );
              }
              if (line.type === 'basmala') {
                return <Basmala key={line.line} height={geo.lineHeight} fontSize={geo.fontSize} />;
              }
              return (
                <View
                  key={line.line}
                  style={{
                    height: geo.lineHeight,
                    flexDirection: RTL_ROW,
                    alignItems: 'center',
                    justifyContent: line.centered ? 'center' : 'space-between',
                  }}>
                  {line.words.map((w) => {
                    const selected = w.ayah_id === selectedAyahId;
                    return (
                      <Text
                        key={w.id}
                        onPress={() => onAyahPress(w.ayah_id)}
                        onLongPress={() => onAyahLongPress(w.ayah_id)}
                        suppressHighlighting
                        allowFontScaling={false}
                        // The glyph is a private code point; screen readers get the real word.
                        accessibilityLabel={w.text_hafs}
                        style={{
                          fontFamily: family,
                          fontSize: geo.fontSize,
                          color: c.ink,
                          includeFontPadding: false,
                          backgroundColor: selected ? c.accentSoft : undefined,
                          borderRadius: 4,
                        }}>
                        {w.glyph}
                      </Text>
                    );
                  })}
                </View>
              );
            })
          : null}
      </View>

      <View style={{ height: geo.footerHeight }} className="items-center justify-center">
        <Text className="font-ui text-[12px] text-muted" allowFontScaling={false} accessibilityLabel={t('common.page', { n: page })}>
          {formatNumber(page)}
        </Text>
      </View>
    </View>
  );
});
