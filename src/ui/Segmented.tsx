import { Pressable, View } from 'react-native';

import { Text } from './Text';

type Props<T extends string> = {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  className?: string;
};

/** A quiet segmented control: thin outline, filled selection. */
export function Segmented<T extends string>({ value, options, onChange, className = '' }: Props<T>) {
  return (
    <View className={`flex-row rounded-full border border-line p-1 ${className}`} accessibilityRole="tablist">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            className={`min-h-[36px] flex-1 items-center justify-center rounded-full px-3 ${selected ? 'bg-accent' : ''}`}>
            <Text variant="label" className={selected ? 'text-bg' : 'text-muted'}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
