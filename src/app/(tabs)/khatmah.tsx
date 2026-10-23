import { router } from 'expo-router';
import { Bell, BellOff } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, View } from 'react-native';

import { deletePlan, markTodayDone, updateReminder, useKhatmah } from '@/features/khatmah/khatmah';
import { daysLeft, pace, pagesRead, streak, totalPages } from '@/features/khatmah/planner';
import { toDateKey } from '@/lib/dates';
import { formatDate, formatPercent, formatTime } from '@/lib/format';
import { useSettings } from '@/stores/settings';
import { useColors } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Rule } from '@/ui/Ornament';
import { Progress } from '@/ui/Progress';
import { Row } from '@/ui/Row';
import { Screen, Section } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { toast, toastError } from '@/ui/Toast';

const openPage = (page: number) => router.push({ pathname: '/mushaf/[page]', params: { page: String(page) } });

export default function KhatmahScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const language = useSettings((s) => s.language);
  const { plan, today, done } = useKhatmah();
  const todayKey = toDateKey();

  if (!plan) {
    return (
      <Screen title={t('khatmah.title')}>
        <View className="px-6 pt-10">
          <Text variant="title">{t('home.noPlan')}</Text>
          <Text variant="body" className="mt-2 text-muted">
            {t('home.noPlanHint')}
          </Text>
          <Button label={t('khatmah.newPlan')} onPress={() => router.push('/khatmah/new')} className="mt-8 self-start" />
        </View>
      </Screen>
    );
  }

  const total = totalPages(plan);
  const read = pagesRead(plan);
  const diff = pace(plan, todayKey);
  const pagesLabel = (n: number) => t('common.pages', { count: Math.abs(n) });
  const streakLabel = (n: number) => (n === 0 ? '—' : t('common.days', { count: n }));

  const confirmEnd = () => {
    const run = () => deletePlan(plan);
    if (Platform.OS === 'web') return run();
    Alert.alert(t('khatmah.endPlan'), t('khatmah.endPlanConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('khatmah.endPlan'), style: 'destructive', onPress: run },
    ]);
  };

  const toggleReminder = async () => {
    try {
      const ok = await updateReminder(plan, plan.reminder_time ? null : '20:00');
      if (!ok) toast(t('khatmah.notificationsDenied'));
    } catch (err) {
      toastError(err);
    }
  };

  return (
    <Screen title={t('khatmah.title')}>
      {plan.completed_at ? (
        <View className="px-6 pt-8">
          <Text variant="title" className="text-accent">
            {t('khatmah.completed')}
          </Text>
          <Text variant="caption" className="mt-2">
            {t('khatmah.completedOn', { date: formatDate(toDateKey(new Date(plan.completed_at)), language) })}
          </Text>
          <Button label={t('khatmah.newAfterComplete')} onPress={() => router.push('/khatmah/new')} className="mt-8 self-start" />
        </View>
      ) : today ? (
        <View className="mx-6 mt-4 rounded-3xl border border-line bg-surface p-6">
          <Text variant="overline">{t('khatmah.today')}</Text>
          <Text variant="title" className="mt-1">
            {t('khatmah.todayRange', { from: today.from_page, to: today.to_page })}
          </Text>
          <Text variant="caption">{pagesLabel(today.to_page - today.from_page + 1)}</Text>
          {today.done_at ? (
            <Text variant="body" className="mt-4 text-accent">
              {t('khatmah.doneToday')}
            </Text>
          ) : (
            <View className="mt-5 flex-row gap-3">
              <Button label={t('khatmah.read')} onPress={() => openPage(plan.current_page)} className="flex-1" />
              <Button variant="quiet" label={t('khatmah.markDone')} onPress={() => markTodayDone(plan)} className="flex-1" />
            </View>
          )}
        </View>
      ) : null}

      <Section title={t('khatmah.progress')}>
        <View className="px-6">
          <View className="flex-row items-baseline justify-between">
            <Text variant="heading">{t('khatmah.pageOf', { current: Math.min(plan.current_page, plan.end_page), total: plan.end_page })}</Text>
            <Text variant="caption">{formatPercent(read / total, language)}</Text>
          </View>
          <Progress value={read / total} className="mt-3" />
          <View className="mt-6 flex-row">
            <Stat
              label={t('khatmah.pace')}
              value={
                diff === 0
                  ? t('khatmah.onTrack')
                  : t(diff > 0 ? 'khatmah.ahead' : 'khatmah.behind', { pages: pagesLabel(diff) })
              }
              tone={diff < 0 ? 'muted' : 'accent'}
            />
            <Stat label={t('khatmah.streak')} value={streakLabel(streak(done, todayKey))} />
            <Stat label={t('khatmah.daysLeft')} value={t('common.days', { count: daysLeft(plan, todayKey) })} />
          </View>
        </View>
      </Section>

      <Rule className="mt-8" />

      <Section>
        <Row
          title={t('khatmah.endsOn', { date: formatDate(plan.end_date, language) })}
          subtitle={formatDate(plan.start_date, language)}
        />
        {!plan.completed_at ? (
          <Row
            title={t('khatmah.reminder')}
            subtitle={plan.reminder_time ? formatTime(plan.reminder_time, language) : t('khatmah.reminderOff')}
            trailing={
              plan.reminder_time ? (
                <Bell size={20} color={colors.accent} strokeWidth={1.6} />
              ) : (
                <BellOff size={20} color={colors.muted} strokeWidth={1.6} />
              )
            }
            onPress={toggleReminder}
          />
        ) : null}
        <Row title={t('khatmah.newPlan')} onPress={() => router.push('/khatmah/new')} />
        <Row
          title={<Text variant="heading" className="text-muted">{t('khatmah.endPlan')}</Text>}
          onPress={confirmEnd}
          divider={false}
        />
      </Section>
    </Screen>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'accent' | 'muted' }) {
  return (
    <View className="flex-1">
      <Text variant="caption">{label}</Text>
      <Text variant="heading" className={tone === 'accent' ? 'text-accent' : tone === 'muted' ? 'text-muted' : ''}>
        {value}
      </Text>
    </View>
  );
}
