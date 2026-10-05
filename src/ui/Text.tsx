import { Text as RNText, type TextProps } from 'react-native';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'label' | 'caption' | 'overline';

const VARIANTS: Record<Variant, string> = {
  display: 'font-ui-semibold text-[30px] leading-[42px] text-ink',
  title: 'font-ui-semibold text-[22px] leading-[32px] text-ink',
  heading: 'font-ui-medium text-[17px] leading-[26px] text-ink',
  body: 'font-ui text-[15px] leading-[24px] text-ink',
  label: 'font-ui-medium text-[14px] leading-[20px] text-ink',
  caption: 'font-ui text-[13px] leading-[20px] text-muted',
  overline: 'font-ui-medium text-[12px] leading-[16px] tracking-wide text-muted',
};

export type AppTextProps = TextProps & { variant?: Variant; className?: string };

/** UI text. Quran text never uses this; it has its own components and fonts. */
export function Text({ variant = 'body', className = '', ...props }: AppTextProps) {
  return <RNText {...props} className={`${VARIANTS[variant]} text-start ${className}`} />;
}
