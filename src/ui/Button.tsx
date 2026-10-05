import type { ReactNode } from 'react';
import { Pressable } from 'react-native';

import { Text } from './Text';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'quiet';
  icon?: ReactNode;
  disabled?: boolean;
  className?: string;
};

export function Button({ label, onPress, variant = 'primary', icon, disabled, className = '' }: Props) {
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className={`min-h-[48px] flex-row items-center justify-center gap-2 rounded-full px-6 ${
        primary ? 'bg-accent active:opacity-80' : 'border border-line active:bg-accent-soft'
      } ${disabled ? 'opacity-40' : ''} ${className}`}>
      {icon}
      <Text variant="label" className={primary ? 'text-bg' : 'text-accent'}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A round, icon-only button with a 44pt touch target. */
export function IconButton({
  icon,
  onPress,
  label,
  className = '',
}: {
  icon: ReactNode;
  onPress: () => void;
  label: string;
  className?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      className={`h-11 w-11 items-center justify-center rounded-full active:bg-accent-soft ${className}`}>
      {icon}
    </Pressable>
  );
}
