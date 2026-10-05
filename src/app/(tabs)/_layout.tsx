import { Tabs, type BottomTabBarProps } from 'expo-router/tabs';
import { BookOpen, CalendarCheck, House, Search, Settings2, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors } from '@/theme/useTheme';
import { Text } from '@/ui/Text';

const ICONS: Record<string, LucideIcon> = {
  index: House,
  surahs: BookOpen,
  search: Search,
  khatmah: CalendarCheck,
  settings: Settings2,
};

export default function TabsLayout() {
  const { t } = useTranslation();
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="surahs" options={{ title: t('tabs.index') }} />
      <Tabs.Screen name="search" options={{ title: t('tabs.search') }} />
      <Tabs.Screen name="khatmah" options={{ title: t('tabs.khatmah') }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings') }} />
    </Tabs>
  );
}

/** A quiet tab bar: hairline top border, thin icons, accent only on the active tab. */
function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-row border-t border-line bg-bg" style={{ paddingBottom: Math.max(insets.bottom, 8) }}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const { options } = descriptors[route.key];
        const Icon = ICONS[route.name] ?? House;
        const color = focused ? colors.accent : colors.muted;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={options.title}
            onPress={() => {
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
            }}
            className="flex-1 items-center gap-1 pt-2.5">
            <Icon size={22} strokeWidth={focused ? 1.9 : 1.5} color={color} />
            <Text variant="caption" className="text-[11px] leading-[14px]" style={{ color }}>
              {options.title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
