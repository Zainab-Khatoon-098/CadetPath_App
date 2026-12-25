import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text } from 'react-native';

import { Student, useAuth } from '@/components/auth-provider';
import { Button, Field, Heading, Page, Body, useThemeColors } from '@/components/ui';
import { theme } from '@/constants/theme';

type FormValues = Omit<Student, 'password'> & { password: string; confirmPassword: string };
type FieldErrors = Partial<Record<keyof FormValues, string>>;

function validate(values: FormValues): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.name.trim()) errors.name = 'Enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = 'Enter a valid email address.';
  if (!/^\d{11}$/.test(values.phone)) errors.phone = 'Enter an 11-digit phone number.';
  if (values.password.length < 8) errors.password = 'Password must be at least 8 characters.';
  if (values.confirmPassword !== values.password) errors.confirmPassword = 'Passwords do not match.';
  return errors;
}

export default function SignUpScreen() {
  const { signUp } = useAuth();
  const colors = useThemeColors();
  const [values, setValues] = useState<FormValues>({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');

  function update<K extends keyof FormValues>(field: K, value: FormValues[K]) {
    const next = { ...values, [field]: value };
    setValues(next);
    if (errors[field] || (field === 'password' && errors.confirmPassword)) {
      const nextErrors = validate(next);
      setErrors((previous) => ({ ...previous, [field]: nextErrors[field], ...(field === 'password' ? { confirmPassword: nextErrors.confirmPassword } : {}) }));
    }
  }

  async function submit() {
    const nextErrors = validate(values);
    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length) return;
    setLoading(true);
    try {
      await signUp({
        name: values.name.trim(),
        email: values.email.trim(),
        phone: values.phone,
        password: values.password,
      });
      router.replace({ pathname: '/(tabs)', params: { notice: 'Account created' } });
    } catch (caught) {
      if (caught instanceof Error && caught.message.includes('already exists')) {
        setErrors((previous) => ({ ...previous, email: caught.message }));
      } else {
        console.error('Unable to create the account.', caught);
        setFormError('Unable to create your account right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}>
      <Page>
        <Heading>Create your account</Heading>
        <Body>Enter your details to get started with CadetPath.</Body>
        <Field
          accessibilityLabel="Full name"
          autoCapitalize="words"
          autoComplete="name"
          error={errors.name}
          label="Full name"
          onChangeText={(text) => update('name', text)}
          placeholder="Your full name"
          value={values.name}
        />
        <Field
          accessibilityLabel="Email address"
          autoCapitalize="none"
          autoComplete="email"
          error={errors.email}
          keyboardType="email-address"
          label="Email"
          onChangeText={(text) => update('email', text)}
          placeholder="you@example.com"
          value={values.email}
        />
        <Field
          accessibilityLabel="11-digit phone number"
          autoComplete="tel"
          error={errors.phone}
          keyboardType="number-pad"
          label="Phone number"
          maxLength={11}
          onChangeText={(text) => update('phone', text.replace(/\D/g, ''))}
          placeholder="03XXXXXXXXX"
          value={values.phone}
        />
        <Field
          accessibilityLabel="Password"
          autoCapitalize="none"
          error={errors.password}
          label="Password"
          onChangeText={(text) => update('password', text)}
          placeholder="At least 8 characters"
          secureTextEntry
          value={values.password}
        />
        <Field
          accessibilityLabel="Confirm password"
          autoCapitalize="none"
          error={errors.confirmPassword}
          label="Confirm password"
          onChangeText={(text) => update('confirmPassword', text)}
          placeholder="Re-enter your password"
          secureTextEntry
          value={values.confirmPassword}
        />
        {formError ? <Text accessibilityRole="alert" style={[styles.formError, { color: colors.danger }]}>{formError}</Text> : null}
        <Button label="Create account" onPress={() => void submit()} loading={loading} />
        <Button label="Back to sign in" onPress={() => router.replace('/login')} variant="secondary" />
      </Page>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  formError: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
});
