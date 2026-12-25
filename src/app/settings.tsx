import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth, type AppPreferences } from '@/components/auth-provider';
import { Body, Card, Heading, Page, SectionTitle } from '@/components/ui';
import { darkColors, theme } from '@/constants/theme';

export default function SettingsScreen() {
  const { user, ready, preferences, updatePreferences } = useAuth();
  const [error, setError] = useState('');
  const colors = preferences.colorScheme === 'Dark' ? darkColors : theme.colors;

  useEffect(() => {
    if (ready && !user) router.replace('/login');
  }, [ready, user]);

  if (!ready || !user) return null;

  async function save(next: AppPreferences) {
    setError('');
    try {
      await updatePreferences(next);
    } catch (caught) {
      console.error('Unable to save settings.', caught);
      setError('Unable to save your settings. Please try again.');
    }
  }

  function reset() {
    Alert.alert(
      'Reset settings?',
      'This restores the Light theme for your account.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          onPress: () => void save({ colorScheme: 'Light' }),
        },
      ],
    );
  }

  return (
    <Page>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back to Profile"
        onPress={() => router.back()}
        style={({ pressed }) => [
          styles.backButton,
          { backgroundColor: colors.surface, borderColor: colors.border },
          pressed && styles.pressed,
        ]}>
        <Text style={[styles.backText, { color: colors.greenDark }]}>Back</Text>
      </Pressable>
      <Heading>Settings</Heading>

      <Card>
        <SectionTitle>Theme</SectionTitle>
        <Body>Choose Light or Dark appearance.</Body>
        <View
          accessibilityRole="radiogroup"
          style={[styles.segmented, { borderColor: colors.border, backgroundColor: colors.background }]}>
          {(['Light', 'Dark'] as const).map((mode) => {
            const selected = preferences.colorScheme === mode;
            return (
              <Pressable
                key={mode}
                accessibilityRole="radio"
                accessibilityLabel={`${mode} theme`}
                accessibilityState={{ selected }}
                onPress={() => void save({ ...preferences, colorScheme: mode })}
                style={({ pressed }) => [
                  styles.segment,
                  { backgroundColor: selected ? colors.green : 'transparent' },
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.segmentText, { color: selected ? colors.white : colors.text }]}>
                  {mode}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Reset settings to defaults"
        onPress={reset}
        style={({ pressed }) => [
          styles.resetButton,
          { backgroundColor: colors.surface, borderColor: colors.border },
          pressed && styles.pressed,
        ]}>
        <Text style={[styles.resetText, { color: colors.greenDark }]}>Reset to defaults</Text>
      </Pressable>
      {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  backButton: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 50,
    paddingHorizontal: 18,
  },
  backText: { fontFamily: theme.font.semibold, fontSize: 16 },
  segmented: {
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    padding: 4,
  },
  segment: { alignItems: 'center', borderRadius: 10, flex: 1, justifyContent: 'center', minHeight: 48 },
  segmentText: { fontFamily: theme.font.semibold, fontSize: 16 },
  resetButton: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 50,
    paddingHorizontal: 18,
  },
  resetText: { fontFamily: theme.font.semibold, fontSize: 16 },
  error: { color: theme.colors.danger, fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
  pressed: { opacity: 0.78 },
});
