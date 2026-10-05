import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from './Text';

type Props = {
  title: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  /** Draw a hairline under the row (off for the last row of a group). */
  divider?: boolean;
  accessibilityLabel?: string;
};

/** A list row with a hairline divider; no boxes, no shadows. */
export function Row({ title, subtitle, leading, trailing, onPress, divider = true, accessibilityLabel }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      className="px-6 active:bg-accent-soft">
      <View className={`min-h-[60px] flex-row items-center gap-4 py-3 ${divider ? 'border-b border-line' : ''}`}>
        {leading}
        <View className="flex-1">
          {typeof title === 'string' ? <Text variant="heading">{title}</Text> : title}
          {subtitle ? typeof subtitle === 'string' ? <Text variant="caption">{subtitle}</Text> : subtitle : null}
        </View>
        {trailing}
      </View>
    </Pressable>
  );
}
