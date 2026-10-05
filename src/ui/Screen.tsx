import type { ReactNode } from 'react';
import { ScrollView, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';

type Props = {
  title?: string;
  /** Right-aligned (in reading direction: trailing) header content. */
  accessory?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  contentContainerClassName?: string;
} & Pick<ScrollViewProps, 'keyboardShouldPersistTaps'>;

/** A tab screen: large quiet title, generous margins, theme background. */
export function Screen({ title, accessory, children, scroll = true, contentContainerClassName = '', ...rest }: Props) {
  const insets = useSafeAreaInsets();
  const header = title ? (
    <View className="flex-row items-center justify-between px-6 pb-2 pt-4">
      <Text variant="display" accessibilityRole="header">
        {title}
      </Text>
      {accessory}
    </View>
  ) : null;

  if (!scroll) {
    return (
      <View className="flex-1 bg-bg" style={{ paddingTop: insets.top }}>
        {header}
        {children}
      </View>
    );
  }
  return (
    <ScrollView
      className="flex-1 bg-bg"
      contentContainerClassName={`pb-10 ${contentContainerClassName}`}
      contentContainerStyle={{ paddingTop: insets.top }}
      {...rest}>
      {header}
      {children}
    </ScrollView>
  );
}

export function Section({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <View className={`mt-7 ${className}`}>
      {title ? (
        <Text variant="overline" className="mb-2 px-6">
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}
