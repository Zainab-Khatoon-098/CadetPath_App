import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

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
  useThemeColors,
} from '@/components/ui';
import { theme } from '@/constants/theme';

type Application = {
  applicationId: string;
  courseTitle?: string;
  courseId?: string;
  status?: string;
  feeStatus?: string;
};
type TestAttempt = { score: number; total: number };
type AttendanceRecord = { classId: string };

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase() ?? '')
    .join('') || 'S';
}

function parseArray<T>(saved: string | null, label: string): T[] {
  if (!saved) return [];
  const parsed: unknown = JSON.parse(saved);
  if (!Array.isArray(parsed)) throw new Error(`Saved ${label} are not valid.`);
  return parsed as T[];
}

export default function ProfileScreen() {
  const { user, ready, signOut } = useAuth();
  const colors = useThemeColors();
  const selectionProgress = useSelectionProgress(user?.email ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [attempts, setAttempts] = useState<TestAttempt[]>([]);
  const [dataError, setDataError] = useState('');

  useFocusEffect(
    useCallback(() => {
      if (!ready) return;
      if (!user) {
        router.replace('/login');
        return;
      }
      let active = true;
      const email = encodeURIComponent(user.email);
      Promise.all([
        AsyncStorage.getItem(`cadetpath.attendance.${email}`),
        AsyncStorage.getItem(`cadetpath.applications.${email}`),
        AsyncStorage.getItem(`cadetpath.testAttempts.${email}`),
      ])
        .then(([savedAttendance, savedApplications, savedAttempts]) => {
          if (!active) return;
          setAttendance(parseArray<AttendanceRecord>(savedAttendance, 'attendance'));
          setApplications(parseArray<Application>(savedApplications, 'applications'));
          setAttempts(parseArray<TestAttempt>(savedAttempts, 'test attempts'));
          setDataError('');
        })
        .catch((caught: unknown) => {
          console.error('Unable to load profile information.', caught);
          if (active) setDataError('Unable to load some profile details right now.');
        });
      return () => {
        active = false;
      };
    }, [ready, user]),
  );

  async function logout() {
    setLoading(true);
    setError('');
    try {
      await signOut();
      router.replace('/login');
    } catch (caught) {
      console.error('Unable to log out.', caught);
      setError('Unable to log out right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function confirmLogout() {
    Alert.alert(
      'Log out?',
      'You can sign in again with your account details.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log out', style: 'destructive', onPress: () => void logout() },
      ],
    );
  }

  if (!ready || !user) return null;

  const latestApplication = applications[applications.length - 1];
  const totalScore = attempts.reduce((sum, attempt) => sum + attempt.score, 0);
  const totalQuestions = attempts.reduce((sum, attempt) => sum + attempt.total, 0);
  const averageScore = totalQuestions ? Math.round((totalScore / totalQuestions) * 100) : null;

  return (
    <Page>
      <Heading>Profile</Heading>
      <Card>
        <View style={styles.identity}>
          <View style={[styles.avatar, { backgroundColor: colors.green }]}>
            <Text style={[styles.avatarText, { color: colors.white }]}>{initials(user.name)}</Text>
          </View>
          <View style={styles.identityDetails}>
            <SectionTitle>{user.name}</SectionTitle>
            <Body>{user.email}</Body>
            <Body>{user.phone}</Body>
          </View>
        </View>
      </Card>

      <Card>
        <SectionTitle>Your next step</SectionTitle>
        <Body>
          {selectionProgress.loading
            ? 'Loading your next step…'
            : selectionProgress.currentStage
              ? `Next: ${selectionProgress.currentStage} preparation`
              : 'Congratulations! You have cleared all four selection stages.'}
        </Body>
      </Card>

      <SectionTitle>Selection Stage Tracker</SectionTitle>
      <SelectionStageTracker progress={selectionProgress} />

      <Card>
        <SectionTitle>Application</SectionTitle>
        <Body>Selected course: {latestApplication?.courseTitle ?? latestApplication?.courseId ?? 'No course selected'}</Body>
        <Body>Application status: {latestApplication ? latestApplication.status ?? 'Submitted' : 'No application'}</Body>
        <Body>Fee status: {latestApplication?.feeStatus ?? 'Pending'}</Body>
      </Card>

      <Card>
        <SectionTitle>Study summary</SectionTitle>
        <Body>Tests taken: {attempts.length}</Body>
        <Body>Average score: {averageScore === null ? 'No test scores yet' : `${averageScore}%`}</Body>
      </Card>

      <Card>
        <SectionTitle>Attendance summary</SectionTitle>
        <Body>Classes attended: {attendance.length}</Body>
      </Card>

      {dataError ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{dataError}</Text> : null}
      <Body style={[styles.disclaimer, { color: colors.muted }]}>
        Student project. Not affiliated with any armed force.
      </Body>
      <Button
        label="Settings"
        accessibilityLabel="Open Settings"
        onPress={() => router.push('/settings')}
        variant="secondary"
      />
      {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
      <Button
        label="Log out"
        accessibilityLabel="Log out of your account"
        onPress={confirmLogout}
        loading={loading}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  identity: { alignItems: 'center', flexDirection: 'row', gap: 14 },
  identityDetails: { flex: 1, gap: 6 },
  avatar: {
    alignItems: 'center',
    borderRadius: 30,
    height: 60,
    justifyContent: 'center',
    width: 60,
  },
  avatarText: { fontFamily: theme.font.bold, fontSize: 18 },
  error: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
  disclaimer: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
});
