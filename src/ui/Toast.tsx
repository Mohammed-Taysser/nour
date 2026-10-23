import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import i18n from '@/i18n';

import { Text } from './Text';

type ToastState = { message: string | null; key: number; show: (message: string) => void; hide: () => void };

export const useToast = create<ToastState>((set) => ({
  message: null,
  key: 0,
  show: (message) => set((s) => ({ message, key: s.key + 1 })),
  hide: () => set({ message: null }),
}));

export const toast = (message: string) => useToast.getState().show(message);

/** For a user action that failed: logs the error and tells the user, without crashing. */
export function toastError(err: unknown) {
  console.warn('Action failed', err);
  toast(i18n.t('errors.actionFailed'));
}

/** A small, unobtrusive confirmation pill near the bottom of the screen. */
export function ToastHost() {
  const { message, key, hide } = useToast();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(hide, 1800);
    return () => clearTimeout(t);
  }, [message, key, hide]);

  if (!message) return null;
  return (
    <View pointerEvents="none" className="absolute inset-x-0 items-center" style={{ bottom: insets.bottom + 96 }}>
      <Animated.View
        key={key}
        entering={FadeInDown.duration(180)}
        exiting={FadeOutDown.duration(160)}
        className="rounded-full bg-ink px-5 py-2.5"
        accessibilityLiveRegion="polite">
        <Text variant="label" className="text-bg">
          {message}
        </Text>
      </Animated.View>
    </View>
  );
}
