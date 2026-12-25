import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ComponentProps } from 'react';

import { useAuth } from '@/components/auth-provider';
import { darkColors, theme } from '@/constants/theme';

const tabIcons = {
  index: ['home-outline', 'home'],
  classes: ['calendar-outline', 'calendar'],
  tests: ['clipboard-outline', 'clipboard'],
  progress: ['stats-chart-outline', 'stats-chart'],
  profile: ['person-outline', 'person'],
} as const;

const tabLabels: Record<keyof typeof tabIcons, string> = {
  index: 'Home',
  classes: 'Classes',
  tests: 'Tests',
  progress: 'Progress',
  profile: 'Profile',
};

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

function CadetPathTabBar({ state, emitter, navigateToTab, insets }: TabBarProps) {
  const { preferences } = useAuth();
  const colors = preferences.colorScheme === 'Dark' ? darkColors : theme.colors;
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.tabBar,
        { backgroundColor: colors.surface, borderTopColor: colors.border },
        { minHeight: 68 + insets.bottom, paddingBottom: Math.max(insets.bottom, 8) },
      ]}>
      <View style={[styles.tabBarContent, { paddingLeft: insets.left, paddingRight: insets.right }]}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const icons = tabIcons[route.name as keyof typeof tabIcons] ?? ['ellipse-outline', 'ellipse'];
          const label = tabLabels[route.name as keyof typeof tabLabels] ?? route.name;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: focused }}
              onPress={() => {
                const event = emitter.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              }}
              style={({ pressed }) => [
                styles.tabItem,
                focused && styles.activeTabItem,
                focused && { backgroundColor: colors.background },
                pressed && styles.pressed,
              ]}>
              <Ionicons
                name={focused ? icons[1] : icons[0]}
                size={22}
                color={focused ? colors.green : colors.muted}
              />
              <Text style={[styles.tabLabel, { color: focused ? colors.green : colors.muted }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.green,
        tabBarInactiveTintColor: theme.colors.muted,
      }}
      tabBar={(props) => <CadetPathTabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="classes" options={{ title: 'Classes' }} />
      <Tabs.Screen name="tests" options={{ title: 'Tests' }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: theme.colors.white,
    borderTopColor: theme.colors.border,
    borderTopWidth: 1,
    paddingTop: 6,
  },
  tabBarContent: { alignItems: 'stretch', flexDirection: 'row', width: '100%' },
  tabItem: {
    alignItems: 'center',
    borderRadius: 12,
    flex: 1,
    justifyContent: 'center',
    minHeight: 58,
    minWidth: 0,
    paddingHorizontal: 1,
  },
  activeTabItem: { backgroundColor: theme.colors.background },
  tabLabel: { color: theme.colors.muted, fontFamily: theme.font.semibold, fontSize: 14, lineHeight: 20 },
  pressed: { opacity: 0.78 },
});
