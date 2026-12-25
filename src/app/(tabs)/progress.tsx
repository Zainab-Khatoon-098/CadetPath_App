import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/components/auth-provider';
import { Body, Button, Card, Heading, Page, SectionTitle, useThemeColors } from '@/components/ui';
import { theme } from '@/constants/theme';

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
type Performance = { subject: string; correct: number; total: number };

function improvementTip(subject: string) {
  const tips: Record<string, string> = {
    English: 'Review grammar rules and practise a short vocabulary set each day.',
    Maths: 'Work through a few timed arithmetic and algebra questions daily.',
    'General Knowledge': 'Review key facts in short sessions and revisit missed topics.',
    Intelligence: 'Practise timed sequences and pattern questions to build accuracy.',
  };
  return tips[subject] ?? `Spend extra practice time reviewing ${subject}.`;
}

function shortDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function ProgressScreen() {
  const { user, ready } = useAuth();
  const colors = useThemeColors();
  const [attempts, setAttempts] = useState<TestAttempt[]>([]);
  const [error, setError] = useState('');
  const [view, setView] = useState<'latest' | 'combined'>('latest');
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
          const sorted = (parsed as TestAttempt[]).sort(
            (left, right) => new Date(right.dateTime).getTime() - new Date(left.dateTime).getTime(),
          );
          setAttempts(sorted);
          setError('');
        })
        .catch((caught: unknown) => {
          console.error('Unable to load progress.', caught);
          if (active) setError('Unable to load your progress right now.');
        });
      return () => {
        active = false;
      };
    }, [ready, user, attemptsKey]),
  );

  const subjectPerformance = useMemo<Performance[]>(() => {
    if (view === 'latest') return attempts[0]?.perSubject ?? [];
    const combined = new Map<string, Performance>();
    attempts.forEach((attempt) => {
      attempt.perSubject.forEach((subject) => {
        const current = combined.get(subject.subject) ?? {
          subject: subject.subject,
          correct: 0,
          total: 0,
        };
        current.correct += subject.correct;
        current.total += subject.total;
        combined.set(subject.subject, current);
      });
    });
    return [...combined.values()];
  }, [attempts, view]);

  const weakestSubject = subjectPerformance.reduce<Performance | null>((weakest, current) => {
    if (!current.total) return weakest;
    if (!weakest || current.correct / current.total < weakest.correct / weakest.total) return current;
    return weakest;
  }, null);

  async function clearHistory() {
    try {
      await AsyncStorage.removeItem(attemptsKey);
      setAttempts([]);
      setError('');
    } catch (caught) {
      console.error('Unable to clear test history.', caught);
      setError('Unable to clear your test history. Please try again.');
    }
  }

  function confirmClearHistory() {
    Alert.alert(
      'Clear test history?',
      'This will remove all saved attempts for your account.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear history', style: 'destructive', onPress: () => void clearHistory() },
      ],
    );
  }

  if (!ready || !user) return null;

  const chartAttempts = [...attempts].reverse();
  const chartWidth = Math.max(280, chartAttempts.length * 68);
  const chartHeight = 210;
  const plotTop = 18;
  const plotBottom = 158;
  const xFor = (index: number) =>
    chartAttempts.length === 1
      ? chartWidth / 2
      : 16 + (index * (chartWidth - 32)) / (chartAttempts.length - 1);
  const yFor = (attempt: TestAttempt) =>
    plotTop + (1 - (attempt.total ? attempt.score / attempt.total : 0)) * (plotBottom - plotTop);

  return (
    <Page>
      <Heading>Your Progress</Heading>
      <Body>Review subject strengths and track every test attempt over time.</Body>
      {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}

      <Card>
        <SectionTitle>Subject performance</SectionTitle>
        <View
          accessibilityRole="tablist"
          style={[styles.switcher, { backgroundColor: colors.background, borderColor: colors.border }]}>
          {([
            ['latest', 'Latest test'],
            ['combined', 'All tests combined'],
          ] as const).map(([key, label]) => {
            const selected = view === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected }}
                onPress={() => setView(key)}
                style={({ pressed }) => [
                  styles.switchOption,
                  { backgroundColor: selected ? colors.green : 'transparent' },
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.switchText, { color: selected ? colors.white : colors.navy }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        {subjectPerformance.length ? (
          subjectPerformance.map((item) => {
            const percent = item.total ? Math.round((item.correct / item.total) * 100) : 0;
            return (
              <View key={item.subject} style={styles.subjectRow}>
                <View style={styles.subjectLabelRow}>
                  <Text style={[styles.subjectName, { color: colors.navy }]}>{item.subject}</Text>
                  <Text style={[styles.subjectScore, { color: colors.muted }]}>{item.correct}/{item.total} · {percent}%</Text>
                </View>
                <View
                  accessibilityRole="image"
                  accessibilityLabel={`${item.subject}: ${percent}% correct`}
                  style={[styles.barTrack, { backgroundColor: colors.border }]}>
                  <View style={[styles.barFill, { backgroundColor: colors.green, width: `${percent}%` }]} />
                </View>
              </View>
            );
          })
        ) : (
          <Body>Complete a test to see subject-wise performance.</Body>
        )}
      </Card>

      {weakestSubject ? (
        <Card style={{ borderColor: colors.gold }}>
          <SectionTitle>Improvement tip</SectionTitle>
          <Body>{improvementTip(weakestSubject.subject)}</Body>
        </Card>
      ) : null}

      <Card>
        <SectionTitle>Score progress</SectionTitle>
        {attempts.length === 1 ? (
          <Body>Take another test to see your progress over time.</Body>
        ) : attempts.length === 0 ? (
          <Body>Take a test to start tracking your scores over time.</Body>
        ) : null}
        {attempts.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ width: chartWidth }}>
            <View style={[styles.chart, { height: chartHeight, width: chartWidth }]}>
              {[0, 0.5, 1].map((fraction) => {
                const y = plotTop + (1 - fraction) * (plotBottom - plotTop);
                return (
                  <View key={fraction} style={[styles.gridLine, { borderTopColor: colors.border, top: y }]}>
                    <Text style={[styles.gridLabel, { backgroundColor: colors.surface, color: colors.muted }]}>{Math.round(fraction * 100)}%</Text>
                  </View>
                );
              })}
              {chartAttempts.slice(1).map((attempt, index) => {
                const previous = chartAttempts[index];
                if (!previous) return null;
                const x1 = xFor(index);
                const y1 = yFor(previous);
                const x2 = xFor(index + 1);
                const y2 = yFor(attempt);
                const length = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
                const angle = Math.atan2(y2 - y1, x2 - x1);
                return (
                  <View
                    key={`line-${attempt.attemptId}`}
                    style={[
                      styles.chartLine,
                      {
                        backgroundColor: colors.green,
                        left: (x1 + x2 - length) / 2,
                        top: (y1 + y2) / 2,
                        transform: [{ rotate: `${angle}rad` }],
                        width: length,
                      },
                    ]}
                  />
                );
              })}
              {chartAttempts.map((attempt, index) => {
                const percent = attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0;
                return (
                  <View
                    key={attempt.attemptId}
                    accessibilityRole="image"
                    accessibilityLabel={`Attempt ${index + 1}: ${percent}% on ${shortDate(attempt.dateTime)}`}
                    style={[
                      styles.chartPoint,
                      { backgroundColor: colors.surface, borderColor: colors.green, left: xFor(index) - 6, top: yFor(attempt) - 6 },
                    ]}
                  />
                );
              })}
              {chartAttempts.map((attempt, index) => (
                <Text
                  key={`date-${attempt.attemptId}`}
                  style={[styles.chartDate, { color: colors.muted, left: xFor(index) - 28 }]}>
                  {shortDate(attempt.dateTime)}
                </Text>
              ))}
            </View>
          </ScrollView>
        ) : null}
      </Card>

      <SectionTitle>All attempts</SectionTitle>
      {attempts.length ? attempts.map((attempt) => (
        <Card key={attempt.attemptId} style={styles.attemptCard}>
          <SectionTitle>{attempt.testName}</SectionTitle>
          <Body>{new Date(attempt.dateTime).toLocaleString()}</Body>
          <Body>Score: {attempt.score}/{attempt.total}</Body>
        </Card>
      )) : (
        <Card>
          <Body>No test attempts yet. Start a test from the Tests tab.</Body>
        </Card>
      )}
      <Button
        label="Clear test history"
        accessibilityLabel="Clear all saved test history"
        onPress={confirmClearHistory}
        variant="secondary"
        disabled={attempts.length === 0}
      />
      <Button
        label="Go to tests"
        accessibilityLabel="Go to the Tests tab"
        onPress={() => router.push('/(tabs)/tests' as never)}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  switcher: {
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 4,
  },
  switchOption: {
    alignItems: 'center',
    borderRadius: 10,
    flexGrow: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 10,
  },
  switchText: { fontFamily: theme.font.semibold, fontSize: 16 },
  subjectRow: { gap: 8 },
  subjectLabelRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  subjectName: { fontFamily: theme.font.semibold, fontSize: 16 },
  subjectScore: { fontFamily: theme.font.regular, fontSize: 16 },
  barTrack: { borderRadius: 6, height: 12, overflow: 'hidden' },
  barFill: { height: '100%' },
  chart: { justifyContent: 'flex-start', overflow: 'visible', position: 'relative' },
  gridLine: { borderTopWidth: 1, left: 36, position: 'absolute', right: 0 },
  gridLabel: {
    fontFamily: theme.font.regular,
    fontSize: 16,
    left: -36,
    position: 'absolute',
    top: -12,
    width: 36,
  },
  chartLine: { height: 3, position: 'absolute' },
  chartPoint: {
    borderRadius: 8,
    borderWidth: 3,
    height: 14,
    position: 'absolute',
    width: 14,
  },
  chartDate: {
    fontFamily: theme.font.regular,
    fontSize: 16,
    position: 'absolute',
    textAlign: 'center',
    top: 174,
    width: 56,
  },
  attemptCard: { gap: 8 },
  error: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
  pressed: { opacity: 0.78 },
});
