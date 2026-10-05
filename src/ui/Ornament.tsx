import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { formatNumber } from '@/i18n';
import { useColors } from '@/theme/useTheme';

import { Text } from './Text';

/** An eight-point star (two squares, one turned 45°) framing a surah or juz number. */
export function NumberStar({ n, size = 40 }: { n: number; size?: number }) {
  const c = useColors();
  const s = size * 0.62;
  const o = (size - s) / 2;
  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Rect x={o} y={o} width={s} height={s} stroke={c.gold} strokeWidth={1} fill="none" />
        <Rect
          x={o}
          y={o}
          width={s}
          height={s}
          stroke={c.gold}
          strokeWidth={1}
          fill="none"
          transform={`rotate(45 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text variant="caption" className="font-ui-medium text-[12px] text-ink">
        {formatNumber(n)}
      </Text>
    </View>
  );
}

/** A thin centered rule with a small diamond, used to separate quiet sections. */
export function Rule({ className = '' }: { className?: string }) {
  const c = useColors();
  return (
    <View className={`flex-row items-center px-6 ${className}`}>
      <View className="h-px flex-1 bg-line" />
      <Svg width={14} height={8} style={{ marginHorizontal: 8 }}>
        <Path d="M7 0 L11 4 L7 8 L3 4 Z" fill={c.gold} />
      </Svg>
      <View className="h-px flex-1 bg-line" />
    </View>
  );
}
