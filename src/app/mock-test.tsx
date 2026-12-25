import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import tests from '@/data/mockTests.json';
import { useAuth, type Student } from '@/components/auth-provider';
import { Body, Button, Card, Heading, Page, SectionTitle, useThemeColors } from '@/components/ui';
import { theme } from '@/constants/theme';

type Test = (typeof tests)[number];
type SubjectScore = { subject: string; correct: number; total: number };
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
  perSubject: SubjectScore[];
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

export default function MockTestScreen() {
  const { user, ready } = useAuth();
  const params = useLocalSearchParams<{ id?: string; runId?: string }>();
  const testId = firstParam(params.id);
  const runId = firstParam(params.runId) ?? 'new-test';
  const test = tests.find((item) => item.id === testId);

  useEffect(() => {
    if (ready && !user) router.replace('/login' as never);
  }, [ready, user]);

  if (!ready || !user) return null;
  if (!test) {
    return (
      <Page>
        <Button
          label="Back to tests"
          accessibilityLabel="Return to the Tests tab"
          onPress={() => router.back()}
          variant="secondary"
        />
        <Heading>Test not found</Heading>
        <Body>Choose a test from the Tests tab.</Body>
      </Page>
    );
  }

  return <TimedTest key={`${test.id}:${runId}`} test={test} user={user} />;
}

function TimedTest({ test, user }: { test: Test; user: Student }) {
  const colors = useThemeColors();
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [remainingSeconds, setRemainingSeconds] = useState(test.durationSeconds);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const startedAt = useRef(0);
  const deadline = useRef(0);
  const answersRef = useRef<number[]>([]);
  const submissionLock = useRef(false);
  const attemptsKey = `cadetpath.testAttempts.${encodeURIComponent(user.email)}`;

  const persistAttempt = useCallback(async () => {
    if (submissionLock.current) return;
    submissionLock.current = true;
    setSubmitting(true);
    setError('');
    try {
      const correct = test.questions.reduce(
        (count, question, index) => count + (answersRef.current[index] === question.answer ? 1 : 0),
        0,
      );
      const subjectTotals = new Map<string, SubjectScore>();
      test.questions.forEach((question, index) => {
        const subject = subjectTotals.get(question.subject) ?? {
          subject: question.subject,
          correct: 0,
          total: 0,
        };
        subject.total += 1;
        if (answersRef.current[index] === question.answer) subject.correct += 1;
        subjectTotals.set(question.subject, subject);
      });

      const saved = await AsyncStorage.getItem(attemptsKey);
      let existing: TestAttempt[] = [];
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (!Array.isArray(parsed)) throw new Error('Saved test attempts are not valid.');
        existing = parsed as TestAttempt[];
      }

      const now = new Date();
      const attempt: TestAttempt = {
        attemptId: `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        testId: test.id,
        testName: test.title,
        dateTime: now.toISOString(),
        score: correct,
        total: test.questions.length,
        correct,
        wrong: test.questions.length - correct,
        timeTaken: Math.min(
          test.durationSeconds,
          Math.max(0, Math.floor((now.getTime() - startedAt.current) / 1000)),
        ),
        perSubject: [...subjectTotals.values()],
      };
      await AsyncStorage.setItem(attemptsKey, JSON.stringify([...existing, attempt]));
      setSubmitted(true);
      router.replace({ pathname: '/results', params: { attemptId: attempt.attemptId } });
    } catch (caught) {
      console.error('Unable to save test attempt.', caught);
      setError('Unable to save your result right now. Please try again.');
      submissionLock.current = false;
    } finally {
      setSubmitting(false);
    }
  }, [test, attemptsKey]);

  useEffect(() => {
    startedAt.current = Date.now();
    deadline.current = startedAt.current + test.durationSeconds * 1000;
    const timer = setInterval(() => {
      const secondsLeft = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setRemainingSeconds(secondsLeft);
      if (secondsLeft === 0) {
        clearInterval(timer);
        void persistAttempt();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [persistAttempt, test.durationSeconds]);

  const question = test.questions[questionIndex];
  if (!question) return null;

  function confirmSubmit() {
    if (submissionLock.current || submitted) return;
    Alert.alert(
      'Submit test?',
      'Your current answers will be scored. Unanswered questions count as incorrect.',
      [
        { text: 'Continue test', style: 'cancel' },
        {
          text: 'Submit test',
          onPress: () => {
            void persistAttempt();
          },
        },
      ],
      { cancelable: true },
    );
  }

  return (
    <Page>
      <Button
        label="Exit test"
        accessibilityLabel="Exit this test and return to the Tests tab"
        onPress={() => router.back()}
        variant="secondary"
      />
      <Heading>{test.title}</Heading>
      <View style={styles.infoRow}>
        <Body>Question {questionIndex + 1} of {test.questions.length}</Body>
        <Text accessibilityLiveRegion="polite" style={[styles.timer, { color: colors.navy }]}>{formatTime(remainingSeconds)}</Text>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: test.questions.length, now: questionIndex + 1 }}
        style={[styles.progressTrack, { backgroundColor: colors.border }]}>
        <View style={[styles.progressFill, { backgroundColor: colors.green, width: `${((questionIndex + 1) / test.questions.length) * 100}%` }]} />
      </View>
      {remainingSeconds <= 60 && remainingSeconds > 0 ? (
        <View accessibilityRole="alert" style={[styles.warning, { backgroundColor: colors.warningSurface, borderColor: colors.gold }]}>
          <Text style={[styles.warningText, { color: colors.navy }]}>
            {remainingSeconds === 60 ? '1 minute remaining.' : 'Less than 1 minute remaining.'}
          </Text>
        </View>
      ) : null}
      <Card>
        <Text style={[styles.subject, { color: colors.green }]}>{question.subject}</Text>
        <SectionTitle>{question.prompt}</SectionTitle>
        {question.options.map((option, index) => {
          const selected = answers[questionIndex] === index;
          return (
            <Pressable
              key={`${questionIndex}-${option}`}
              accessibilityRole="radio"
              accessibilityLabel={`Option ${index + 1}: ${option}`}
              accessibilityState={{ selected }}
              onPress={() => {
                const next = [...answersRef.current];
                next[questionIndex] = index;
                answersRef.current = next;
                setAnswers(next);
              }}
              style={({ pressed }) => [
                styles.option,
                { backgroundColor: selected ? colors.selectedSurface : colors.surface, borderColor: selected ? colors.green : colors.border },
                pressed && styles.pressed,
              ]}>
              <View style={[styles.radio, { borderColor: selected ? colors.green : colors.muted }]}>
                {selected ? <View style={[styles.radioDot, { backgroundColor: colors.green }]} /> : null}
              </View>
              <Text style={[styles.optionText, { color: selected ? colors.greenDark : colors.navy, fontFamily: selected ? theme.font.semibold : theme.font.regular }]}>{option}</Text>
            </Pressable>
          );
        })}
      </Card>
      {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
      <View style={styles.navigation}>
        <View style={styles.navigationButton}>
          <Button
            label="Previous"
            accessibilityLabel="Go to the previous question"
            onPress={() => setQuestionIndex((current) => Math.max(0, current - 1))}
            variant="secondary"
            disabled={questionIndex === 0 || submitting}
          />
        </View>
        <View style={styles.navigationButton}>
          {questionIndex < test.questions.length - 1 ? (
            <Button
              label="Next"
              accessibilityLabel="Go to the next question"
              onPress={() => setQuestionIndex((current) => Math.min(test.questions.length - 1, current + 1))}
              disabled={submitting}
            />
          ) : (
            <Button
              label="Submit test"
              accessibilityLabel="Review and submit this test"
              onPress={confirmSubmit}
              loading={submitting}
            />
          )}
        </View>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  infoRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  timer: { fontFamily: theme.font.bold, fontSize: 18, lineHeight: 27 },
  progressTrack: { borderRadius: 5, height: 10, overflow: 'hidden' },
  progressFill: { height: '100%' },
  warning: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  warningText: { fontFamily: theme.font.semibold, fontSize: 16, lineHeight: 24 },
  subject: { fontFamily: theme.font.semibold, fontSize: 16, lineHeight: 24 },
  option: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 54,
    paddingHorizontal: 14,
  },
  optionText: { flex: 1, fontSize: 16, lineHeight: 24 },
  radio: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 2,
    height: 20,
    justifyContent: 'center',
    width: 20,
  },
  radioDot: { borderRadius: 5, height: 10, width: 10 },
  navigation: { flexDirection: 'row', gap: 10 },
  navigationButton: { flex: 1 },
  error: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
  pressed: { opacity: 0.8 },
});
