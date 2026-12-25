import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/components/auth-provider';
import { darkColors, theme } from '@/constants/theme';

export default function SplashScreen() {
  const { user, ready, preferences } = useAuth();
  const colors = preferences.colorScheme === 'Dark' ? darkColors : theme.colors;
  const [elapsed, setElapsed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setElapsed(true), 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (ready && elapsed) router.replace(user ? '/(tabs)' : '/login');
  }, [ready, elapsed, user]);

  return (
    <SafeAreaView style={[
      styles.container,
      { backgroundColor: preferences.colorScheme === 'Dark' ? colors.background : colors.greenDark },
    ]}>
      <View style={[styles.mark, { borderColor: colors.gold }]} accessibilityElementsHidden>
        <Text style={[styles.markText, { color: colors.gold }]}>S</Text>
      </View>
      <Text style={[styles.name, { color: preferences.colorScheme === 'Dark' ? colors.text : colors.white }]}>Shaheen Forces Prep Academy</Text>
      <Text style={[styles.tagline, { color: preferences.colorScheme === 'Dark' ? colors.text : colors.white }]}>Prepare with purpose. Progress with confidence.</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 28,
  },
  mark: {
    alignItems: 'center',
    borderRadius: 40,
    borderWidth: 2,
    height: 80,
    justifyContent: 'center',
    marginBottom: 26,
    width: 80,
  },
  markText: { fontFamily: theme.font.bold, fontSize: 28 },
  name: {
    fontFamily: theme.font.bold,
    fontSize: 28,
    lineHeight: 36,
    textAlign: 'center',
  },
  tagline: {
    fontFamily: theme.font.regular,
    fontSize: 18,
    lineHeight: 28,
    marginTop: 16,
    textAlign: 'center',
  },
});
