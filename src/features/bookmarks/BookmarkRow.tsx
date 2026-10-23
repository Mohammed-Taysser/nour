import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text as RNText } from 'react-native';

import { getAyah, getPageInfo, getSurahs } from '@/db/quran';
import { useQuranQuery } from '@/db/useQuranQuery';
import type { Language } from '@/stores/settings';
import { FONTS } from '@/theme/tokens';
import { useColors } from '@/theme/useTheme';
import { IconButton } from '@/ui/Button';
import { Row } from '@/ui/Row';

import { removeBookmark, type Bookmark } from './bookmarks';

/** A saved page or ayah: opens it in the Mushaf, with a delete button. */
export function BookmarkRow({ bookmark, last, language }: { bookmark: Bookmark; last: boolean; language: Language }) {
  const { t } = useTranslation();
  const colors = useColors();
  const surahs = useQuranQuery('surahs', getSurahs);
  const ayah = useQuranQuery(bookmark.ayah_id ? `ayah:${bookmark.ayah_id}` : null, (db) => getAyah(db, bookmark.ayah_id!));
  const info = useQuranQuery(`page-info:${bookmark.page}`, (db) => getPageInfo(db, bookmark.page));
  const surah = surahs?.find((s) => s.id === (ayah?.surah ?? info?.surah));
  const surahName = surah ? (language === 'ar' ? surah.name_ar : surah.name_simple) : '';

  return (
    <Row
      onPress={() =>
        router.push({
          pathname: '/mushaf/[page]',
          params: bookmark.ayah_id
            ? { page: String(bookmark.page), ayah: String(bookmark.ayah_id) }
            : { page: String(bookmark.page) },
        })
      }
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
