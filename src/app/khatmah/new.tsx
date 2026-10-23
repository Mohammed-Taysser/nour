import { router } from 'expo-router';
import { Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createPlan } from '@/features/khatmah/khatmah';
import { endDateFor, pagesPerDay } from '@/features/khatmah/planner';
import { formatNumber } from '@/i18n';
import { toDateKey } from '@/lib/dates';
import { formatDate, formatTime } from '@/lib/format';
import { useSettings } from '@/stores/settings';
import { useColors } from '@/theme/useTheme';
import { Button, IconButton } from '@/ui/Button';
import { Segmented } from '@/ui/Segmented';
import { Text } from '@/ui/Text';
import { toast, toastError } from '@/ui/Toast';

const DURATIONS = [7, 15, 30, 60, 90, 180, 365];
const TIMES = ['05:00', '07:00', '13:00', '17:00', '20:00', '22:00'];

type Start = 'beginning' | 'lastRead';

export default function NewKhatmah() {
  const { t } = useTranslation();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const language = useSettings((s) => s.language);
  const lastRead = useSettings((s) => s.lastRead);
  const [days, setDays] = useState(30);
  const [start, setStart] = useState<Start>('beginning');
  const [reminder, setReminder] = useState<string | null>('20:00');
  const [creating, setCreating] = useState(false);

  const startPage = start === 'lastRead' && lastRead ? lastRead.page : 1;
  const pages = 604 - startPage + 1;
  const perDay = pagesPerDay(pages, days);
  const ends = endDateFor(toDateKey(), days);

  const create = async () => {
    // Asking for notification permission can take a while; ignore further taps.
    if (creating) return;
    setCreating(true);
    try {
      const reminderOk = await createPlan({ days, startPage, reminderTime: reminder });
      if (!reminderOk) toast(t('khatmah.notificationsDenied'));
    } catch (err) {
      // The plan is saved before the reminder is scheduled, so this is
      // usually only the reminder failing; close the sheet either way.
      toastError(err);
    }
    router.back();
  };

  return (
    <ScrollView
      className="flex-1 bg-surface"
      contentContainerClassName="px-6 pt-6"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
      <Text variant="title">{t('khatmah.newPlan')}</Text>

      <Text variant="overline" className="mb-2 mt-6">
        {t('khatmah.duration')}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {DURATIONS.map((d) => (
          <Chip key={d} label={t('common.days', { count: d })} selected={d === days} onPress={() => setDays(d)} />
        ))}
      </View>
      <View className="mt-3 flex-row items-center justify-between rounded-2xl border border-line px-3">
        <Text variant="body" className="ms-1">
          {t('khatmah.daysLabel')}
        </Text>
        <View className="flex-row items-center">
          <IconButton icon={<Minus size={18} color={colors.ink} />} label="−" onPress={() => setDays((d) => Math.max(1, d - 1))} />
          <Text variant="heading" className="min-w-[44px] text-center">
            {formatNumber(days)}
          </Text>
          <IconButton icon={<Plus size={18} color={colors.ink} />} label="+" onPress={() => setDays((d) => Math.min(1000, d + 1))} />
        </View>
      </View>

      {lastRead && lastRead.page > 1 ? (
        <>
          <Text variant="overline" className="mb-2 mt-6">
            {t('khatmah.startFrom')}
          </Text>
          <Segmented<Start>
            value={start}
            onChange={setStart}
            options={[
              { value: 'beginning', label: t('khatmah.startFromBeginning') },
              { value: 'lastRead', label: t('khatmah.startFromLastRead', { n: lastRead.page }) },
            ]}
          />
        </>
      ) : null}

      <Text variant="overline" className="mb-2 mt-6">
        {t('khatmah.reminderTime')}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        <Chip label={t('khatmah.reminderOff')} selected={reminder === null} onPress={() => setReminder(null)} />
        {TIMES.map((time) => (
          <Chip key={time} label={formatTime(time, language)} selected={reminder === time} onPress={() => setReminder(time)} />
        ))}
      </View>

      <View className="mt-8 rounded-3xl bg-bg p-5">
        <Text variant="heading">{t('khatmah.perDay', { pages: t('common.pages', { count: perDay }) })}</Text>
        <Text variant="caption" className="mt-1">
          {t('khatmah.endsOn', { date: formatDate(ends, language) })}
        </Text>
      </View>

      <Button label={t('khatmah.create')} onPress={create} disabled={creating} className="mt-6" />
    </ScrollView>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      className={`min-h-[40px] justify-center rounded-full border px-4 ${
        selected ? 'border-accent bg-accent' : 'border-line active:bg-accent-soft'
      }`}>
      <Text variant="label" className={selected ? 'text-bg' : 'text-ink'}>
        {label}
      </Text>
    </Pressable>
  );
}
