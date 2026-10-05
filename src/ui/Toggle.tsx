import { Pressable, Switch } from 'react-native';

import { useColors } from '@/theme/useTheme';

import { Text } from './Text';

/** A full-width switch row with a hairline divider. */
export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      className="min-h-[52px] flex-row items-center justify-between border-b border-line">
      <Text variant="body" className="flex-1">
        {label}
      </Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.accent, false: colors.line }} thumbColor={colors.surface} />
    </Pressable>
  );
}
