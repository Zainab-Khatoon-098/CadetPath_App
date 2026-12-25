import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import schedule from '@/data/schedule.json';
import tests from '@/data/mockTests.json';
import { useAuth } from '@/components/auth-provider';
import { Body, Button, Card, Heading, Page, SectionTitle } from '@/components/ui';
import { darkColors, theme } from '@/constants/theme';

type Application = { applicationId?: string; courseTitle?: string; feeStatus?: string };
type Attempt = { testId: string };
type NotificationItem = { id: string; title: string; detail: string; time: string };
type ClassItem = (typeof schedule)[number];

const notificationIds = ['next-class', 'pending-test', 'fee-status', 'application-status'];

function nextScheduledClass(now: Date) {
  const upcomingClasses: { item: ClassItem; start: Date }[] = [];
  const dayIndexes: Record<string, number> = {
    Sunday: 0,
    Monday: 1,
    Tuesday: 2,
    Wednesday: 3,
    Thursday: 4,
    Friday: 5,
    Saturday: 6,
  };
  for (const item of schedule) {
    const targetDay = dayIndexes[item.day];
    if (targetDay === undefined) continue;
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let offset = (targetDay - now.getDay() + 7) % 7;
    const [hours, minutes] = item.startTime.split(':').map(Number);
    start.setDate(start.getDate() + offset);
    start.setHours(hours, minutes, 0, 0);
    if (start <= now) {
      offset = 7;
      start.setDate(start.getDate() + offset);
    }
    upcomingClasses.push({ item, start });
  }
  upcomingClasses.sort((left, right) => left.start.getTime() - right.start.getTime());
  return upcomingClasses[0] ?? null;
}

export default function NotificationsScreen() {
  const { user, ready, preferences } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const colors = preferences.colorScheme === 'Dark' ? darkColors : theme.colors;
  const storageKey = user
    ? `cadetpath.notificationsRead.${encodeURIComponent(user.email)}`
    : '';

  const loadNotifications = useCallback(async (email: string) => {
    const encodedEmail = encodeURIComponent(email);
    const [savedReadIds, savedApplications, savedAttempts] = await Promise.all([
      AsyncStorage.getItem(`cadetpath.notificationsRead.${encodedEmail}`),
      AsyncStorage.getItem(`cadetpath.applications.${encodedEmail}`),
      AsyncStorage.getItem(`cadetpath.testAttempts.${encodedEmail}`),
    ]);

    let savedReads: string[] = [];
    if (savedReadIds) {
      const parsed: unknown = JSON.parse(savedReadIds);
      if (!Array.isArray(parsed) || !parsed.every((id) => typeof id === 'string')) {
        throw new Error('Saved notification status is not valid.');
      }
      savedReads = parsed;
    }
    let applications: Application[] = [];
    if (savedApplications) {
      const parsed: unknown = JSON.parse(savedApplications);
      if (!Array.isArray(parsed)) throw new Error('Saved applications are not valid.');
      applications = parsed as Application[];
    }
    let attempts: Attempt[] = [];
    if (savedAttempts) {
      const parsed: unknown = JSON.parse(savedAttempts);
      if (!Array.isArray(parsed)) throw new Error('Saved test attempts are not valid.');
      attempts = parsed as Attempt[];
    }

    const now = new Date();
    const upcoming = nextScheduledClass(now);
    const nextTest = tests.find((test) => !attempts.some((attempt) => attempt.testId === test.id));
    const latestApplication = applications[applications.length - 1];
    const feePaid = latestApplication?.feeStatus === 'Paid';
    const items: NotificationItem[] = [
      {
        id: 'next-class',
        title: 'Next class reminder',
        detail: upcoming
          ? `${upcoming.item.subject} with ${upcoming.item.instructor} at ${upcoming.item.time}.`
          : 'Open Classes to check your next scheduled session.',
        time: upcoming ? `Starts ${upcoming.start.toLocaleString()}` : 'Schedule update',
      },
      {
        id: 'pending-test',
        title: 'Pending test',
        detail: nextTest
          ? `${nextTest.title} is ready when you are.`
          : 'You have completed each test. Retake one to keep practising.',
        time: nextTest ? 'Practice reminder' : 'Study reminder',
      },
      {
        id: 'fee-status',
        title: 'Fee status',
        detail: feePaid
          ? 'Your course fee is marked as paid.'
          : latestApplication
            ? 'Your course fee is still pending.'
            : 'Submit an application to view your fee status.',
        time: feePaid ? 'Payment complete' : 'Status update',
      },
      {
        id: 'application-status',
        title: 'Application status',
        detail: latestApplication
          ? `${latestApplication.courseTitle ?? 'Your selected course'} application is submitted.`
          : 'Choose a course and submit an application to get started.',
        time: latestApplication ? 'Application update' : 'Application reminder',
      },
    ];
    setReadIds(savedReads);
    setNotifications(items);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!ready) return;
      if (!user) {
        router.replace('/login');
        return;
      }
      let active = true;
      loadNotifications(user.email)
        .then(() => {
          if (active) setError('');
        })
        .catch((caught: unknown) => {
          console.error('Unable to load notifications.', caught);
          if (active) setError('Unable to load your notifications right now.');
        });
      return () => {
        active = false;
      };
    }, [ready, user, loadNotifications]),
  );

  async function saveReadIds(next: string[]) {
    setSaving(true);
    setError('');
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(next));
      setReadIds(next);
    } catch (caught) {
      console.error('Unable to save notification status.', caught);
      setError('Unable to save notification status. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  if (!ready || !user) return null;

  const unreadCount = notifications.filter((item) => !readIds.includes(item.id)).length;

  return (
    <Page>
      <Button
        label="Back"
        accessibilityLabel="Return to Home"
        onPress={() => router.back()}
        variant="secondary"
      />
      <View style={styles.headingRow}>
        <Heading>Notifications</Heading>
        {unreadCount ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications as read"
            accessibilityState={{ disabled: saving }}
            disabled={saving}
            onPress={() => void saveReadIds(notificationIds)}
            style={({ pressed }) => [styles.markAll, { borderColor: colors.border }, pressed && styles.pressed]}>
            <Text style={[styles.markAllText, { color: colors.greenDark }]}>Mark all as read</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
      {unreadCount === 0 ? (
        <Card>
          <SectionTitle>You are all caught up</SectionTitle>
          <Body>There are no unread notifications.</Body>
        </Card>
      ) : null}
      {notifications.map((item) => {
        const isRead = readIds.includes(item.id);
        return (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}. ${item.detail}. ${isRead ? 'Read' : 'Unread'}. Mark as read`}
            accessibilityState={{ disabled: saving, selected: isRead }}
            disabled={saving || isRead}
            onPress={() => void saveReadIds([...readIds, item.id])}
            style={({ pressed }) => pressed && styles.pressed}>
            <Card style={[styles.notificationCard, { borderColor: colors.border }]}>
              <View style={styles.notificationTitleRow}>
                <SectionTitle>{item.title}</SectionTitle>
                {!isRead ? <View style={[styles.unreadDot, { backgroundColor: colors.green }]} /> : null}
              </View>
              <Body>{item.detail}</Body>
              <Text style={[styles.time, { color: colors.muted }]}>{item.time}</Text>
            </Card>
          </Pressable>
        );
      })}
    </Page>
  );
}

const styles = StyleSheet.create({
  headingRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
  markAll: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 12,
  },
  markAllText: { fontFamily: theme.font.semibold, fontSize: 16 },
  notificationCard: { gap: 10 },
  notificationTitleRow: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  unreadDot: { borderRadius: 6, height: 12, width: 12 },
  time: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 22 },
  error: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
  pressed: { opacity: 0.78 },
});
