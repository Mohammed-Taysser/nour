import { memo } from 'react';
import { Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { FONTS } from '@/theme/tokens';
import { useColors } from '@/theme/useTheme';

type Props = { name: string; width: number; height: number; fontSize: number };

/**
 * The surah title band: a thin double frame with small diamond finials,
 * in the spirit of the printed Mushaf's headers but drawn with restraint.
 */
export const SurahHeader = memo(function SurahHeader({ name, width, height, fontSize }: Props) {
  const c = useColors();
  const h = Math.min(height * 0.86, fontSize * 2.1);
  const inset = 3;
  const finial = (x: number) => `M${x} ${h / 2 - 5} L${x + 5} ${h / 2} L${x} ${h / 2 + 5} L${x - 5} ${h / 2} Z`;
  return (
    <View
      style={{ width, height, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}
      accessibilityRole="header">
      <Svg width={width} height={h} style={{ position: 'absolute' }}>
        <Rect x={0.5} y={0.5} width={width - 1} height={h - 1} rx={h / 2} stroke={c.gold} strokeWidth={1} fill="none" />
        <Rect
          x={inset + 0.5}
          y={inset + 0.5}
          width={width - inset * 2 - 1}
          height={h - inset * 2 - 1}
          rx={(h - inset * 2) / 2}
          stroke={c.gold}
          strokeOpacity={0.55}
          strokeWidth={0.75}
          fill={c.accentSoft}
        />
        <Path d={finial(h * 0.75)} fill={c.gold} />
        <Path d={finial(width - h * 0.75)} fill={c.gold} />
      </Svg>
      <Text
        style={{ fontFamily: FONTS.quran, fontSize: fontSize * 0.92, color: c.ink, includeFontPadding: false }}
        allowFontScaling={false}>
        {`سُورَةُ ${name}`}
      </Text>
    </View>
  );
});

export const Basmala = memo(function Basmala({ height, fontSize }: { height: number; fontSize: number }) {
  const c = useColors();
  return (
    <View style={{ height, alignItems: 'center', justifyContent: 'center' }}>
      <Text
        style={{ fontFamily: FONTS.quran, fontSize: fontSize * 1.08, color: c.ink, includeFontPadding: false }}
        allowFontScaling={false}>
        بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ
      </Text>
    </View>
  );
});
