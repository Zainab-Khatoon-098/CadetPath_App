import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import tests from '@/data/mockTests.json';
import { useAuth } from '@/components/auth-provider';
import { Body, Button, Card, Heading, Page, SectionTitle, useThemeColors } from '@/components/ui';
import { theme } from '@/constants/theme';

type TestAttempt = {
  attemptId: string;
  testId: string;
  score: number;
  total: number;
  dateTime: string;
};

export default function TestsScreen() {
  const { user, ready } = useAuth();
  const colors = useThemeColors();
  const [attempts, setAttempts] = useState<TestAttempt[]>([]);
  const [error, setError] = useState('');
  const attemptsKey = user
    ? `cadetpath.testAttempts.${encodeURIComponent(user.email)}`
    : '';

  useFocusEffect(
    useCallback(() => {
      if (!ready) return;
      if (!user) {
        router.replace('/login' as never);
        return;
      }
      let active = true;
      AsyncStorage.getItem(attemptsKey)
        .then((saved) => {
          if (!active) return;
          if (!saved) {
            setAttempts([]);
            setError('');
            return;
          }
          const parsed: unknown = JSON.parse(saved);
          if (!Array.isArray(parsed)) throw new Error('Saved test attempts are not valid.');
          setAttempts(parsed as TestAttempt[]);
          setError('');
        })
        .catch((caught: unknown) => {
          console.error('Unable to load test attempts.', caught);
          if (active) setError('Unable to load test history right now.');
        });
      return () => {
        active = false;
      };
    }, [ready, user, attemptsKey]),
  );

  if (!ready || !user) return null;

  return (
    <Page>
      <Heading>Mock Tests</Heading>
      <Body>Choose a test, work at your own pace, and review your results after each attempt.</Body>
      {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
      {tests.map((test) => {
        const testAttempts = attempts.filter((attempt) => attempt.testId === test.id);
        const bestScore = testAttempts.reduce((best, attempt) => Math.max(best, attempt.score), 0);
        return (
          <Card key={test.id}>
            <SectionTitle>{test.title}</SectionTitle>
            <Body>{test.description}</Body>
            <Body>{test.questions.length} questions · {Math.ceil(test.durationSeconds / 60)} minutes</Body>
            <Text style={[styles.status, { color: colors.greenDark }]}>
              {testAttempts.length
                ? `Attempted · Best score ${bestScore}/${test.questions.length} · ${testAttempts.length} ${testAttempts.length === 1 ? 'attempt' : 'attempts'}`
                : 'Not attempted'}
            </Text>
            <Button
              label={testAttempts.length ? 'Retake test' : 'Start test'}
              accessibilityLabel={`${testAttempts.length ? 'Retake' : 'Start'} ${test.title}`}
              onPress={() =>
                router.push({
                  pathname: '/mock-test',
                  params: {
                    id: test.id,
                    runId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                  },
                })
              }
              variant="secondary"
            />
          </Card>
        );
      })}
      <Button
        label="View all results"
        accessibilityLabel="View all test results"
        onPress={() => router.push('/(tabs)/progress' as never)}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  status: { fontFamily: theme.font.semibold, fontSize: 16, lineHeight: 24 },
  error: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
});
