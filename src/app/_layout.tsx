import { Inter_400Regular, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AuthProvider, useAuth } from '@/components/auth-provider';
import { darkColors, theme } from '@/constants/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_600SemiBold, Inter_700Bold });

  useEffect(() => {
    if (loaded || error) void SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <AuthProvider>
      <AppNavigator />
    </AuthProvider>
  );
}

function AppNavigator() {
  const { preferences } = useAuth();
  const backgroundColor =
    preferences.colorScheme === 'Dark' ? darkColors.background : theme.colors.background;
  return (
    <>
      <StatusBar style={preferences.colorScheme === 'Dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="courses" />
        <Stack.Screen name="branch-info" />
        <Stack.Screen name="course-details" />
        <Stack.Screen name="admission-form" />
        <Stack.Screen name="payment" />
        <Stack.Screen name="receipt" />
      </Stack>
    </>
  );
}
