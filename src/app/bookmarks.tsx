import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBookmarks } from '@/features/bookmarks/bookmarks';
import { BookmarkRow } from '@/features/bookmarks/BookmarkRow';
import { isAppRTL } from '@/i18n/direction';
import { useSettings } from '@/stores/settings';
import { useColors } from '@/theme/useTheme';
import { IconButton } from '@/ui/Button';
import { goBackOrHome } from '@/ui/MessageScreen';
import { Text } from '@/ui/Text';

/** Every saved page and ayah, newest first. */
export default function BookmarksScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const language = useSettings((s) => s.language);
  const bookmarks = useBookmarks();
  const Back = isAppRTL() ? ChevronRight : ChevronLeft;

  return (
    <View className="flex-1 bg-bg" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center gap-1 border-b border-line px-2 pb-1">
        <IconButton
          icon={<Back size={24} color={colors.ink} strokeWidth={1.6} />}
          label={t('common.close')}
          onPress={goBackOrHome}
        />
        <Text variant="heading" accessibilityRole="header" className="flex-1">
          {t('home.bookmarks')}
        </Text>
      </View>
      <FlatList
        data={bookmarks}
        keyExtractor={(b) => String(b.id)}
        renderItem={({ item, index }) => (
          <BookmarkRow bookmark={item} last={index === bookmarks.length - 1} language={language} />
        )}
        ListEmptyComponent={
          <Text variant="body" className="px-6 pt-6 text-muted">
            {t('home.noBookmarks')}
          </Text>
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      />
    </View>
  );
}
