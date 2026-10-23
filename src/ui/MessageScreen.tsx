import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useColors } from '@/theme/useTheme';

import { Button } from './Button';
import { Text } from './Text';

/**
 * A full-screen, quiet message with one action: errors and "not found".
 * Sets its own background so it also works outside the themed root layout.
 */
export function MessageScreen({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  const colors = useColors();
  return (
    <View className="flex-1 justify-center px-8" style={{ backgroundColor: colors.bg }}>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      {body ? (
        <Text variant="body" className="mt-2 text-muted">
          {body}
        </Text>
      ) : null}
      {action ? <Button label={action.label} onPress={action.onPress} className="mt-8 self-start" /> : null}
    </View>
  );
}

/** For routes whose param does not match anything (e.g. a broken deep link). */
export function NotFoundScreen() {
  const { t } = useTranslation();
  return (
    <MessageScreen
      title={t('errors.notFound')}
      body={t('errors.notFoundBody')}
      action={{ label: t('errors.goBack'), onPress: goBackOrHome }}
    />
  );
}

/** Close the current screen, or go home when it was opened directly (deep link). */
export function goBackOrHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
