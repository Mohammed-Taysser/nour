import { Text as RNText, type TextProps } from 'react-native';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'label' | 'caption' | 'overline';

const VARIANTS: Record<Variant, { base: string; color: string }> = {
  display: { base: 'font-ui-semibold text-[30px] leading-[42px]', color: 'text-ink' },
  title: { base: 'font-ui-semibold text-[22px] leading-[32px]', color: 'text-ink' },
  heading: { base: 'font-ui-medium text-[17px] leading-[26px]', color: 'text-ink' },
  body: { base: 'font-ui text-[15px] leading-[24px]', color: 'text-ink' },
  label: { base: 'font-ui-medium text-[14px] leading-[20px]', color: 'text-ink' },
  caption: { base: 'font-ui text-[13px] leading-[20px]', color: 'text-muted' },
  overline: { base: 'font-ui-medium text-[12px] leading-[16px] tracking-wide', color: 'text-muted' },
};

/** A theme color class passed by the caller replaces the variant's default color. */
const COLOR_CLASS = /(^|\s)text-(ink|muted|accent|bg|gold|surface)(\s|$)/;

export type AppTextProps = TextProps & { variant?: Variant; className?: string };

/** UI text. Quran text never uses this; it has its own components and fonts. */
export function Text({ variant = 'body', className = '', ...props }: AppTextProps) {
  const v = VARIANTS[variant];
  const color = COLOR_CLASS.test(className) ? '' : v.color;
  return <RNText {...props} className={`${v.base} ${color} text-start ${className}`} />;
}
