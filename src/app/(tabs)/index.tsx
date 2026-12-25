import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import schedule from '@/data/schedule.json';
import { useAuth } from '@/components/auth-provider';
import {
  Body,
  Button,
  Card,
  Heading,
  Page,
  SectionTitle,
  SelectionStageTracker,
  useSelectionProgress,
} from '@/components/ui';
import { darkColors, theme } from '@/constants/theme';

const notificationKeys = ['next-class', 'pending-test', 'fee-status', 'application-status'];

type TestAttempt = {
  testName: string;
  score: number;
  total: number;
  dateTime: string;
};

export default function HomeScreen() {
  const { user, ready, preferences } = useAuth();
  const colors = preferences.colorScheme === 'Dark' ? darkColors : theme.colors;
  const params = useLocalSearchParams<{ notice?: string | string[] }>();
  const notice = Array.isArray(params.notice) ? params.notice[0] : params.notice;
  const nextClass = schedule[0];
  const firstName = user?.name.trim().split(/\s+/)[0] ?? 'Student';
  const selectionProgress = useSelectionProgress(user?.email ?? '');
  const [admissionComplete, setAdmissionComplete] = useState(false);
  const [testAttempts, setTestAttempts] = useState<TestAttempt[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(4);
  const [dataError, setDataError] = useState('');

  useEffect(() => {
    if (ready && !user) router.replace('/login');
  }, [ready, user]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!user) {
        setAdmissionComplete(false);
        return;
      }
      const key = `cadetpath.applications.${encodeURIComponent(user.email)}`;
      AsyncStorage.getItem(key)
        .then((saved) => {
          if (!active) return;
          if (!saved) {
            setAdmissionComplete(false);
            return;
          }
          const parsed: unknown = JSON.parse(saved);
          if (!Array.isArray(parsed)) throw new Error('Saved applications are not valid.');
          const applications = parsed as { feeStatus?: 'Paid' | 'Pending' }[];
          setAdmissionComplete(applications.some((application) => application.feeStatus === 'Paid'));
        })
        .catch((error: unknown) => {
          console.error('Unable to load admission status.', error);
          if (active) {
            setAdmissionComplete(false);
            setDataError('Some saved home information could not be loaded.');
          }
        });
      return () => {
        active = false;
      };
    }, [user]),
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!user) {
        setTestAttempts([]);
        return;
      }
      const key = `cadetpath.testAttempts.${encodeURIComponent(user.email)}`;
      AsyncStorage.getItem(key)
        .then((saved) => {
          if (!active) return;
          if (!saved) {
            setTestAttempts([]);
            return;
          }
          const parsed: unknown = JSON.parse(saved);
          if (!Array.isArray(parsed)) throw new Error('Saved test attempts are not valid.');
          setTestAttempts(
            (parsed as TestAttempt[]).sort(
              (left, right) => new Date(right.dateTime).getTime() - new Date(left.dateTime).getTime(),
            ),
          );
        })
        .catch((error: unknown) => {
          console.error('Unable to load test summary.', error);
          if (active) {
            setTestAttempts([]);
            setDataError('Some saved home information could not be loaded.');
          }
        });
      return () => {
        active = false;
      };
    }, [user]),
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!user) {
        setUnreadNotifications(0);
        return;
      }
      const key = `cadetpath.notificationsRead.${encodeURIComponent(user.email)}`;
      AsyncStorage.getItem(key)
        .then((saved) => {
          if (!active) return;
          if (!saved) {
            setUnreadNotifications(4);
            return;
          }
          const parsed: unknown = JSON.parse(saved);
          if (!Array.isArray(parsed) || !parsed.every((id) => typeof id === 'string')) {
            throw new Error('Saved notification status is not valid.');
          }
          const readSet = new Set(parsed);
          setUnreadNotifications(notificationKeys.filter((id) => !readSet.has(id)).length);
        })
        .catch((error: unknown) => {
          console.error('Unable to load notification count.', error);
          if (active) {
            setUnreadNotifications(4);
            setDataError('Some saved home information could not be loaded.');
          }
        });
      return () => {
        active = false;
      };
    }, [user]),
  );

  return (
    <Page>
      <View style={styles.top}>
        <View style={styles.greeting}>
          <Text style={[styles.eyebrow, { color: colors.green }]}>SHAHEEN FORCES PREP ACADEMY</Text>
          <Heading>Welcome back, {firstName}</Heading>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Notifications, ${unreadNotifications} unread`}
          onPress={() => router.push('/notifications')}
          style={({ pressed }) => [styles.bell, pressed && styles.pressed]}>
          <Ionicons name="notifications-outline" size={27} color={colors.navy} />
          {unreadNotifications > 0 ? (
            <View style={[styles.badge, { backgroundColor: colors.danger }]}>
                <Text style={[styles.badgeText, { color: colors.white }]}>{unreadNotifications > 9 ? '9+' : unreadNotifications}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {notice === 'Account created' ? (
        <View accessibilityRole="alert" style={[styles.accountCreated, { backgroundColor: colors.successSurface, borderColor: colors.success }]}>
          <Text style={[styles.accountCreatedText, { color: colors.success }]}>Account created</Text>
        </View>
      ) : null}
      {dataError ? <Text accessibilityRole="alert" style={[styles.dataError, { color: colors.danger }]}>{dataError}</Text> : null}

      <Card style={[styles.hero, { backgroundColor: colors.greenDark, borderColor: colors.greenDark }]}>
        <Text style={[styles.heroTitle, { color: colors.white }]}>Your next step</Text>
        <Text style={[styles.heroBody, { color: colors.white }]}>
          {selectionProgress.loading
            ? 'Checking your selection progress.'
            : selectionProgress.currentStage
              ? `Next: ${selectionProgress.currentStage} preparation`
              : 'Congratulations! You have cleared all four selection stages.'}
        </Text>
      </Card>

      <SectionTitle>Selection Stage Tracker</SectionTitle>
      {user ? <SelectionStageTracker progress={selectionProgress} /> : null}

      <Card style={[admissionComplete ? styles.completeFeeCard : styles.pendingFeeCard, { borderColor: admissionComplete ? colors.success : colors.gold }]}>
        <SectionTitle>{admissionComplete ? 'Admission complete' : 'Fee status'}</SectionTitle>
        <Body>{admissionComplete ? 'Fee status: Paid' : 'Fee status: Pending'}</Body>
        {admissionComplete ? null : (
          <Button
            label="Open payment"
            accessibilityLabel="Open admission payment"
            onPress={() => router.push('/payment')}
            variant="secondary"
          />
        )}
      </Card>

      <Card>
        <SectionTitle>Test summary</SectionTitle>
        <Body>Tests taken: {testAttempts.length}</Body>
        <Body>
          Latest score:{' '}
          {testAttempts[0]
            ? `${testAttempts[0].score}/${testAttempts[0].total} · ${testAttempts[0].testName}`
            : 'No tests taken yet'}
        </Body>
        <Button
          label="View test progress"
          accessibilityLabel="View test progress and results"
          onPress={() => router.push('/(tabs)/progress' as never)}
          variant="secondary"
        />
      </Card>

      <SectionTitle>Quick actions</SectionTitle>
      <View style={styles.actions}>
        <Button label="Courses" onPress={() => router.push('/courses')} variant="secondary" />
        <Button label="Classes" onPress={() => router.push('/(tabs)/classes')} variant="secondary" />
        <Button label="Mock tests" onPress={() => router.push('/(tabs)/tests')} variant="secondary" />
        <Button label="Branch info" onPress={() => router.push('/branch-info')} variant="secondary" />
      </View>

      <View style={styles.sectionRow}>
        <SectionTitle>Next class</SectionTitle>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="View all classes"
          onPress={() => router.push('/(tabs)/classes')}
          style={({ pressed }) => [styles.viewAll, pressed && styles.pressed]}>
          <Text style={[styles.viewAllText, { color: colors.greenDark }]}>View all</Text>
        </Pressable>
      </View>
      <Card>
        <Text style={[styles.classSubject, { color: colors.navy }]}>{nextClass.subject}</Text>
        <Body>{nextClass.day} · {nextClass.time}</Body>
        <Body>{nextClass.instructor} · {nextClass.location}</Body>
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'flex-start', flexDirection: 'row', gap: 12, justifyContent: 'space-between' },
  greeting: { flex: 1, gap: 10 },
  eyebrow: { fontFamily: theme.font.bold, fontSize: 16, letterSpacing: 0.4 },
  bell: { alignItems: 'center', height: 52, justifyContent: 'center', width: 52 },
  badge: {
    alignItems: 'center',
    backgroundColor: theme.colors.danger,
    borderRadius: 10,
    height: 20,
    justifyContent: 'center',
    position: 'absolute',
    right: 0,
    top: 0,
    width: 20,
  },
  badgeText: { fontFamily: theme.font.bold, fontSize: 16 },
  hero: { padding: 22 },
  heroTitle: { fontFamily: theme.font.bold, fontSize: 22, lineHeight: 30 },
  heroBody: { fontFamily: theme.font.regular, fontSize: 18, lineHeight: 27 },
  completeFeeCard: {},
  pendingFeeCard: {},
  accountCreated: {
    borderRadius: theme.radius,
    borderWidth: 1,
    padding: 14,
  },
  accountCreatedText: {
    fontFamily: theme.font.semibold,
    fontSize: 16,
    lineHeight: 23,
  },
  actions: { gap: 10 },
  sectionRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  viewAll: { alignItems: 'center', justifyContent: 'center', minHeight: 48, paddingHorizontal: 8 },
  viewAllText: { fontFamily: theme.font.semibold, fontSize: 16 },
  classSubject: { fontFamily: theme.font.semibold, fontSize: 22 },
  dataError: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
  pressed: { opacity: 0.78 },
});
