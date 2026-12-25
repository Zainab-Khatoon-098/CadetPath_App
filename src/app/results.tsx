import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import tests from '@/data/mockTests.json';
import { useAuth } from '@/components/auth-provider';
import { Body, Button, Card, Heading, Page, SectionTitle, useThemeColors } from '@/components/ui';
import { theme } from '@/constants/theme';

type TestAttempt = {
  attemptId: string;
  testId: string;
  testName: string;
  dateTime: string;
  score: number;
  total: number;
  correct: number;
  wrong: number;
  timeTaken: number;
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}m ${remainder}s`;
}

export default function ResultsScreen() {
  const { user, ready } = useAuth();
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ attemptId?: string }>();
  const requestedAttemptId = firstParam(params.attemptId);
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
          setAttempts((parsed as TestAttempt[]).sort(
            (left, right) => new Date(right.dateTime).getTime() - new Date(left.dateTime).getTime(),
          ));
          setError('');
        })
        .catch((caught: unknown) => {
          console.error('Unable to load the test result.', caught);
          if (active) setError('Unable to load your result right now.');
        });
      return () => {
        active = false;
      };
    }, [ready, user, attemptsKey]),
  );

  if (!ready || !user) return null;

  const result =
    attempts.find((attempt) => attempt.attemptId === requestedAttemptId) ?? attempts[0];
  const currentIndex = tests.findIndex((test) => test.id === result?.testId);
  const nextTest = tests[(currentIndex + 1 + tests.length) % tests.length];

  return (
    <Page>
      <Button
        label="Back to tests"
        accessibilityLabel="Return to the Tests tab"
        onPress={() => router.back()}
        variant="secondary"
      />
      <Heading>Test Result</Heading>
      {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
      {!result ? (
        <Card>
          <SectionTitle>No test result found</SectionTitle>
          <Body>Complete a test to view its score and performance.</Body>
        </Card>
      ) : (
        <>
          <Card>
            <SectionTitle>{result.testName}</SectionTitle>
            <Text style={[styles.score, { color: colors.green }]}>{result.score} / {result.total}</Text>
            <Body>Correct: {result.correct}</Body>
            <Body>Wrong: {result.wrong}</Body>
            <Body>Time taken: {formatTime(result.timeTaken)}</Body>
            <Body>{new Date(result.dateTime).toLocaleString()}</Body>
          </Card>
          <Button
            label="Start next test"
            accessibilityLabel={`Start the next test, ${nextTest.title}`}
            onPress={() =>
              router.replace({
                pathname: '/mock-test',
                params: {
                  id: nextTest.id,
                  runId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                },
              })
            }
          />
          <Button
            label="View all results"
            accessibilityLabel="View all test results and progress"
            onPress={() => router.replace('/(tabs)/progress' as never)}
            variant="secondary"
          />
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  score: { fontFamily: theme.font.bold, fontSize: 28, lineHeight: 36 },
  error: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
});
