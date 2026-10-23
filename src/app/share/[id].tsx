import * as Sharing from 'expo-sharing';
import { useLocalSearchParams } from 'expo-router';
import { Minus, Plus } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text as RNText, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { getAyah, getSurahs } from '@/db/quran';
import { useQuranDb } from '@/db/QuranDb';
import { useQuranQuery } from '@/db/useQuranQuery';
import { copyText, loadShareAyahs, shareOptions, shareText } from '@/features/share/actions';
import { formatAyahs, reference, type ShareAyah } from '@/features/share/formatAyahs';
import { formatNumber } from '@/i18n';
import { toArabicDigits } from '@/lib/arabic/normalize';
import { toPositiveInt } from '@/lib/params';
import { FONTS } from '@/theme/tokens';
import { useColors } from '@/theme/useTheme';
import { Button, IconButton } from '@/ui/Button';
import { NotFoundScreen } from '@/ui/MessageScreen';
import { Segmented } from '@/ui/Segmented';
import { Text } from '@/ui/Text';
import { toastError } from '@/ui/Toast';
import { Toggle } from '@/ui/Toggle';

type Mode = 'text' | 'image';
const MAX_IMAGE_AYAHS = 15;

export default function ShareSheet() {
  const params = useLocalSearchParams<{ id: string; mode?: Mode }>();
  const ayahId = toPositiveInt(params.id);
  const { t } = useTranslation();
  const db = useQuranDb();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const card = useRef<View>(null);

  const ayah = useQuranQuery(ayahId ? `ayah:${ayahId}` : null, (d) => getAyah(d, ayahId!));
  const surahs = useQuranQuery('surahs', getSurahs);
  const surah = surahs?.find((s) => s.id === ayah?.surah);

  const [mode, setMode] = useState<Mode>(params.mode === 'image' ? 'image' : 'text');
  const [from, setFrom] = useState<number | null>(null);
  const [to, setTo] = useState<number | null>(null);
  const [includeReference, setIncludeReference] = useState(true);
  const [includeTranslation, setIncludeTranslation] = useState(false);
  const [includeTafsir, setIncludeTafsir] = useState(false);
  const [rows, setRows] = useState<ShareAyah[]>([]);

  const first = from ?? ayah?.ayah ?? 1;
  const last = to ?? ayah?.ayah ?? 1;
  // Ayah ids are sequential, so the range maps directly onto ids.
  const firstId = ayah ? ayah.id - (ayah.ayah - first) : 0;
  const lastId = ayah ? ayah.id + (last - ayah.ayah) : 0;

  useEffect(() => {
    if (!ayah) return;
    let alive = true;
    loadShareAyahs(db, firstId, lastId)
      .then((r) => alive && setRows(r))
      .catch(toastError);
    return () => {
      alive = false;
    };
  }, [db, ayah, firstId, lastId]);

  const options = useMemo(
    () =>
      surah ? shareOptions(surah, { includeReference, includeTranslation, includeTafsir: mode === 'text' && includeTafsir }) : null,
    [surah, includeReference, includeTranslation, includeTafsir, mode],
  );
  const text = options ? formatAyahs(rows, options) : '';

  if (ayahId === null || ayah === null) return <NotFoundScreen />;
  if (!ayah || !surah || !options) return <View className="flex-1 bg-surface" />;

  const setRange = (nextFrom: number, nextTo: number) => {
    const maxSpan = mode === 'image' ? MAX_IMAGE_AYAHS - 1 : surah.ayah_count;
    const f = Math.max(1, Math.min(nextFrom, surah.ayah_count));
    let l = Math.max(f, Math.min(nextTo, surah.ayah_count));
    if (l - f > maxSpan) l = f + maxSpan;
    setFrom(f);
    setTo(l);
  };

  const shareImage = async () => {
    if (!card.current) return;
    const uri = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile' });
    await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
  };

  const send = () => (mode === 'text' ? shareText(text) : shareImage()).catch(toastError);

  return (
    <ScrollView
      className="flex-1 bg-surface"
      contentContainerClassName="px-6 pt-6"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
      <Text variant="title">{t('share.title')}</Text>
      <Text variant="caption">{t('common.surah', { name: surah.name_ar })}</Text>

      <Segmented<Mode>
        className="mt-5"
        value={mode}
        onChange={(m) => {
          setMode(m);
          if (m === 'image') setRange(first, last);
        }}
        options={[
          { value: 'text', label: t('share.asText') },
          { value: 'image', label: t('share.asImage') },
        ]}
      />

      <View className="mt-5 flex-row gap-4">
        <Stepper label={t('share.from')} value={first} onChange={(v) => setRange(v, Math.max(v, last))} colors={colors} />
        <Stepper label={t('share.to')} value={last} onChange={(v) => setRange(Math.min(first, v), v)} colors={colors} />
      </View>

      <View className="mt-4">
        <Toggle label={t('share.includeReference')} value={includeReference} onChange={setIncludeReference} />
        <Toggle label={t('share.includeTranslation')} value={includeTranslation} onChange={setIncludeTranslation} />
        {mode === 'text' ? (
          <Toggle label={t('share.includeTafsir')} value={includeTafsir} onChange={setIncludeTafsir} />
        ) : null}
      </View>

      {mode === 'text' ? (
        <View className="mt-5 rounded-3xl border border-line bg-bg p-5">
          <Text variant="body" className="leading-[28px]" selectable>
            {text}
          </Text>
        </View>
      ) : (
        <View className="mt-5 items-center">
          <View ref={card} collapsable={false} style={{ backgroundColor: colors.bg }} className="w-full rounded-3xl p-7">
            <View className="mb-5 h-px bg-gold opacity-40" />
            <RNText
              style={{
                fontFamily: FONTS.quran,
                fontSize: 23,
                lineHeight: 46,
                color: colors.ink,
                textAlign: 'center',
                writingDirection: 'rtl',
              }}>
              {rows.map((r) => `${r.text} ﴿${toArabicDigits(r.ayah)}﴾`).join(' ')}
            </RNText>
            {includeTranslation ? (
              <RNText className="mt-5 font-ui text-[14px] leading-[22px]" style={{ color: colors.muted, textAlign: 'center' }}>
                {rows.map((r) => r.translation).join(' ')}
              </RNText>
            ) : null}
            {includeReference ? (
              <RNText className="mt-5 font-ui-medium text-[13px]" style={{ color: colors.accent, textAlign: 'center' }}>
                {reference(rows.length ? rows : [{ ayah: first, text: '' }], options)}
              </RNText>
            ) : null}
            <View className="mt-5 h-px bg-gold opacity-40" />
          </View>
        </View>
      )}

      <View className="mt-6 flex-row gap-3">
        {mode === 'text' ? (
          <Button
            variant="quiet"
            label={t('share.copy')}
            onPress={() => copyText(text, t('share.copied')).catch(toastError)}
            className="flex-1"
          />
        ) : null}
        <Button label={t('share.send')} onPress={send} className="flex-1" />
      </View>
    </ScrollView>
  );
}

function Stepper({
  label,
  value,
  onChange,
  colors,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View className="flex-1 rounded-2xl border border-line px-3 py-2">
      <Text variant="caption">{label}</Text>
      <View className="flex-row items-center justify-between">
        <IconButton icon={<Minus size={18} color={colors.ink} />} label="−" onPress={() => onChange(value - 1)} />
        <Text variant="heading">{formatNumber(value)}</Text>
        <IconButton icon={<Plus size={18} color={colors.ink} />} label="+" onPress={() => onChange(value + 1)} />
      </View>
    </View>
  );
}
