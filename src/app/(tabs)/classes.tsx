import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import schedule from '@/data/schedule.json';
import { useAuth } from '@/components/auth-provider';
import { Body, Button, Card, Heading, Page, SectionTitle, useThemeColors } from '@/components/ui';
import { theme } from '@/constants/theme';

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
type ScheduleClass = {
  id: string;
  day: string;
  subject: string;
  instructor: string;
  startTime: string;
  durationMinutes: number;
  time: string;
  location: string;
  meetLink?: string | null;
  topics: string[];
};
const classes: ScheduleClass[] = schedule;
type AttendanceRecord = {
  classId: string;
  className: string;
  date: string;
  time: string;
};
type ClassStatus = 'Upcoming' | 'Live now' | 'Completed';

function todayName() {
  return days[(new Date().getDay() + 6) % 7] ?? 'Monday';
}

function dateForClassDay(day: string) {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekdayOffset = (now.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - weekdayOffset + (now.getDay() === 0 ? 7 : 0));
  const dayIndex = days.indexOf(day as (typeof days)[number]);
  monday.setDate(monday.getDate() + dayIndex);
  return monday;
}

function classTimes(item: ScheduleClass, selectedDay: string) {
  const date = dateForClassDay(selectedDay);
  const [hours, minutes] = item.startTime.split(':').map(Number);
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hours, minutes);
  const end = new Date(start.getTime() + item.durationMinutes * 60_000);
  return { start, end };
}

function getStatus(item: ScheduleClass, selectedDay: string, now: Date): ClassStatus {
  const { start, end } = classTimes(item, selectedDay);
  if (now < start) return 'Upcoming';
  if (now < end) return 'Live now';
  return 'Completed';
}

function countdown(item: ScheduleClass, selectedDay: string, now: Date) {
  const { start } = classTimes(item, selectedDay);
  const totalMinutes = Math.max(0, Math.ceil((start.getTime() - now.getTime()) / 60_000));
  const dayCount = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (dayCount > 0) return `Starts in ${dayCount}d ${hours}h ${minutes}m`;
  return `Starts in ${hours}h ${minutes}m`;
}

function formatMarkedTime(value: string) {
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatLocalDate(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function ClassesScreen() {
  const { user, ready } = useAuth();
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ classId?: string }>();
  const classId = Array.isArray(params.classId) ? params.classId[0] : params.classId;
  const [selectedDay, setSelectedDay] = useState<string>(todayName());
  const [selectedSubject, setSelectedSubject] = useState('All subjects');
  const [now, setNow] = useState(() => new Date());
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [toast, setToast] = useState('');
  const [attendanceError, setAttendanceError] = useState('');
  const [markingAttendance, setMarkingAttendance] = useState(false);
  const attendanceLock = useRef(false);

  const attendanceKey = user
    ? `cadetpath.attendance.${encodeURIComponent(user.email)}`
    : '';
  const subjects = useMemo(
    () => ['All subjects', ...new Set(classes.map((item) => item.subject))],
    [],
  );
  const classroom = classId ? classes.find((item) => item.id === classId) : undefined;
  const dayClasses = useMemo(
    () =>
      classes.filter(
        (item) =>
          item.day === selectedDay &&
          (selectedSubject === 'All subjects' || item.subject === selectedSubject),
      ),
    [selectedDay, selectedSubject],
  );

  useEffect(() => {
    if (ready && !user) router.replace('/login' as never);
  }, [ready, user]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      let active = true;
      AsyncStorage.getItem(attendanceKey)
        .then((saved) => {
          if (!active) return;
          if (!saved) {
            setAttendance([]);
            return;
          }
          const parsed: unknown = JSON.parse(saved);
          if (!Array.isArray(parsed)) throw new Error('Saved attendance records are not valid.');
          setAttendance(parsed as AttendanceRecord[]);
        })
        .catch((error: unknown) => {
          console.error('Unable to load attendance records.', error);
          if (active) setAttendanceError('Unable to load attendance records.');
        });
      return () => {
        active = false;
      };
    }, [user, attendanceKey]),
  );

  function joinClass(item: ScheduleClass) {
    router.push({ pathname: '/(tabs)/classes', params: { classId: item.id } });
  }

  async function openMeetingLink(item: ScheduleClass) {
    if (item.meetLink) {
      try {
        await Linking.openURL(item.meetLink);
      } catch (error) {
        console.error('Unable to open the class meeting link.', error);
        setAttendanceError('Unable to open the meeting link. Please try again.');
      }
    }
  }

  async function markAttendance(item: ScheduleClass) {
    if (!user || attendanceLock.current) return;
    attendanceLock.current = true;
    setMarkingAttendance(true);
    setAttendanceError('');
    setToast('');
    try {
      const saved = await AsyncStorage.getItem(attendanceKey);
      let records: AttendanceRecord[] = [];
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (!Array.isArray(parsed)) throw new Error('Saved attendance records are not valid.');
        records = parsed as AttendanceRecord[];
      }
      const existing = records.find((record) => record.classId === item.id);
      if (existing) {
        setAttendance(records);
        setToast(`Attendance marked for ${item.subject}`);
        setTimeout(() => setToast(''), 3500);
        return;
      }

      const markedAt = new Date();
      const record: AttendanceRecord = {
        classId: item.id,
        className: item.subject,
        date: formatLocalDate(markedAt),
        time: markedAt.toISOString(),
      };
      const next = [...records, record];
      await AsyncStorage.setItem(attendanceKey, JSON.stringify(next));
      setAttendance(next);
      setToast(`Attendance marked for ${item.subject}`);
      setTimeout(() => setToast(''), 3500);
    } catch (error) {
      console.error('Unable to mark attendance.', error);
      setAttendanceError('Unable to mark attendance. Please try again.');
    } finally {
      attendanceLock.current = false;
      setMarkingAttendance(false);
    }
  }

  if (!ready || !user) return null;

  if (classroom) {
    const marked = attendance.find((record) => record.classId === classroom.id);
    const status = getStatus(classroom, classroom.day, now);
    return (
      <Page>
        <Button
          label="Back"
          accessibilityLabel="Return to the class schedule"
          onPress={() => router.back()}
          variant="secondary"
        />
        <Heading>{classroom.subject}</Heading>
        <Card>
          <SectionTitle>Classroom</SectionTitle>
          <Body>Instructor: {classroom.instructor}</Body>
          <Body>{classroom.day} · {classroom.time}</Body>
          <Body>{classroom.location}</Body>
          <SectionTitle>Topics</SectionTitle>
          {classroom.topics.map((topic) => <Body key={topic}>• {topic}</Body>)}
        </Card>
        {toast ? (
          <View accessibilityRole="alert" style={[styles.toast, { backgroundColor: colors.successSurface, borderColor: colors.success }]}>
              <Text style={[styles.toastText, { color: colors.success }]}>{toast}</Text>
          </View>
        ) : null}
        {attendanceError ? (
          <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{attendanceError}</Text>
        ) : null}
        {classroom.meetLink ? (
          <Button
            label="Join online class"
            accessibilityLabel={`Open online meeting for ${classroom.subject}`}
            onPress={() => void openMeetingLink(classroom)}
            variant="secondary"
          />
        ) : null}
        {marked ? (
          <View
            accessibilityRole="button"
            accessibilityLabel={`Attendance marked for ${classroom.subject} at ${formatMarkedTime(marked.time)}`}
            accessibilityState={{ disabled: true }}
            style={[styles.markedButton, { backgroundColor: colors.successSurface, borderColor: colors.success }]}>
            <Text style={[styles.check, { color: colors.success }]}>✓</Text>
            <Text style={[styles.markedButtonText, { color: colors.success }]}>Attendance marked · {formatMarkedTime(marked.time)}</Text>
          </View>
        ) : (
          <Button
            label={markingAttendance ? 'Marking attendance' : 'Mark attendance'}
            accessibilityLabel={`Mark attendance for ${classroom.subject}`}
            onPress={() => void markAttendance(classroom)}
            disabled={status !== 'Live now' || markingAttendance}
          />
        )}
        <Card>
          <SectionTitle>Recording</SectionTitle>
          <Body>Recording will be available after the class.</Body>
        </Card>
      </Page>
    );
  }

  return (
    <Page>
      <Heading>Class Schedule</Heading>
      <Body>Choose a day to see your classes and upcoming sessions.</Body>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.daySelector}>
        {days.map((day) => {
          const selected = day === selectedDay;
          const isToday = day === todayName();
          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={`${day}${isToday ? ', today' : ''}`}
              accessibilityState={{ selected }}
              onPress={() => setSelectedDay(day)}
              style={({ pressed }) => [
                styles.dayChip,
                { backgroundColor: selected ? colors.green : colors.surface, borderColor: selected ? colors.green : colors.border },
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.dayText, { color: selected ? colors.white : colors.navy }]}>{day.slice(0, 3)}</Text>
              {isToday ? <Text style={[styles.todayLabel, { color: selected ? colors.white : colors.greenDark }]}>Today</Text> : null}
            </Pressable>
          );
        })}
      </ScrollView>

      <SectionTitle>Filter by subject</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subjectFilters}>
        {subjects.map((subject) => {
          const selected = subject === selectedSubject;
          return (
            <Pressable
              key={subject}
              accessibilityRole="button"
              accessibilityLabel={`Show ${subject}`}
              accessibilityState={{ selected }}
              onPress={() => setSelectedSubject(subject)}
              style={({ pressed }) => [
                styles.subjectChip,
                { backgroundColor: selected ? colors.green : colors.surface, borderColor: selected ? colors.green : colors.border },
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.subjectText, { color: selected ? colors.white : colors.navy }]}>{subject}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {attendanceError ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{attendanceError}</Text> : null}
      {dayClasses.length ? dayClasses.map((item) => {
        const status = getStatus(item, selectedDay, now);
        return (
          <Card key={item.id}>
            <View style={styles.cardHeading}>
              <SectionTitle>{item.subject}</SectionTitle>
              <Text style={[
                styles.status,
                { backgroundColor: status === 'Live now' ? colors.green : status === 'Completed' ? colors.selectedSurface : colors.warningSurface },
                { color: status === 'Live now' ? colors.white : colors.navy },
              ]}>
                {status}
              </Text>
            </View>
            <Body>Instructor: {item.instructor}</Body>
            <Body>Time: {item.time}</Body>
            <Body>{item.location === 'Online' && item.meetLink ? `Online: ${item.meetLink}` : item.location}</Body>
            {status === 'Upcoming' ? (
              <Text style={[styles.countdown, { color: colors.greenDark }]}>{countdown(item, selectedDay, now)}</Text>
            ) : null}
            {status === 'Live now' ? (
              <Button
                label="Join class"
                accessibilityLabel={`Join ${item.subject} class`}
                onPress={() => void joinClass(item)}
              />
            ) : null}
            {status === 'Completed' ? (
              <Button
                label="Watch recording"
                accessibilityLabel={`Watch ${item.subject} class recording`}
                onPress={() => router.push({ pathname: '/(tabs)/classes', params: { classId: item.id } })}
                variant="secondary"
              />
            ) : null}
          </Card>
        );
      }) : (
        <Card>
          <SectionTitle>No classes found</SectionTitle>
          <Body>There are no classes for this day and subject filter.</Body>
        </Card>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  daySelector: { flexDirection: 'row', gap: 8, paddingRight: 20 },
  dayChip: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 56,
    minWidth: 76,
    paddingHorizontal: 10,
  },
  dayText: { fontFamily: theme.font.semibold, fontSize: 16 },
  todayLabel: { fontFamily: theme.font.regular, fontSize: 16, marginTop: 2 },
  subjectFilters: { flexDirection: 'row', gap: 8, paddingRight: 20 },
  subjectChip: {
    alignItems: 'center',
    borderRadius: 22,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
  },
  subjectText: { fontFamily: theme.font.semibold, fontSize: 16 },
  cardHeading: { alignItems: 'flex-start', flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
  status: {
    alignSelf: 'flex-start',
    borderRadius: 18,
    fontFamily: theme.font.semibold,
    fontSize: 16,
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  countdown: { fontFamily: theme.font.semibold, fontSize: 16, lineHeight: 24 },
  toast: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  toastText: { fontFamily: theme.font.semibold, fontSize: 16, lineHeight: 24 },
  markedButton: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    minHeight: 50,
    paddingHorizontal: 14,
  },
  check: { fontFamily: theme.font.bold, fontSize: 18 },
  markedButtonText: { fontFamily: theme.font.semibold, fontSize: 16 },
  error: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
  pressed: { opacity: 0.78 },
});
