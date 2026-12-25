import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text } from 'react-native';

import { useAuth } from '@/components/auth-provider';
import { Body, Button, Field, Heading, Page, useThemeColors } from '@/components/ui';
import { theme } from '@/constants/theme';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const colors = useThemeColors();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setLoading(true);
    setError('');
    try {
      const signedIn = await signIn(email, password);
      if (!signedIn) {
        setError('Email or password is incorrect');
        return;
      }
      router.replace('/(tabs)');
    } catch (caught) {
      console.error('Unable to sign in.', caught);
      setError('Unable to sign in right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.keyboard}>
      <Page style={styles.page}>
        <Text style={[styles.brand, { color: colors.green }]}>SHAHEEN FORCES PREP ACADEMY</Text>
        <Heading>Welcome back</Heading>
        <Body>Sign in to continue your preparation.</Body>
        <Field
          accessibilityLabel="Email address"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          label="Email"
          onChangeText={setEmail}
          placeholder="you@example.com"
          returnKeyType="next"
          value={email}
        />
        <Field
          accessibilityLabel="Password"
          autoCapitalize="none"
          label="Password"
          onChangeText={setPassword}
          onSubmitEditing={() => void submit()}
          placeholder="Enter your password"
          returnKeyType="done"
          secureTextEntry={!showPassword}
          value={password}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
          onPress={() => setShowPassword((visible) => !visible)}
          style={({ pressed }) => [styles.showPassword, pressed && styles.pressed]}>
          <Text style={[styles.showPasswordText, { color: colors.greenDark }]}>{showPassword ? 'Hide password' : 'Show password'}</Text>
        </Pressable>
        {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
        <Button label="Sign in" onPress={() => void submit()} loading={loading} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go to sign up"
          onPress={() => router.push('/sign-up')}
          style={({ pressed }) => [styles.signupLink, pressed && styles.pressed]}>
          <Text style={[styles.linkText, { color: colors.greenDark }]}>New to CadetPath? Create an account</Text>
        </Pressable>
        <Text style={[styles.footer, { color: colors.muted }]}>Student project. Not affiliated with any armed force.</Text>
      </Page>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  page: { flexGrow: 1, justifyContent: 'center' },
  brand: {
    fontFamily: theme.font.bold,
    fontSize: 16,
    letterSpacing: 0.6,
  },
  showPassword: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 48, paddingHorizontal: 2 },
  showPasswordText: { fontFamily: theme.font.semibold, fontSize: 16 },
  error: { fontFamily: theme.font.semibold, fontSize: 16, lineHeight: 24 },
  signupLink: { alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  linkText: { fontFamily: theme.font.semibold, fontSize: 16, textAlign: 'center' },
  footer: {
    fontFamily: theme.font.regular,
    fontSize: 16,
    lineHeight: 23,
    marginTop: 24,
    textAlign: 'center',
  },
  pressed: { opacity: 0.78 },
});
