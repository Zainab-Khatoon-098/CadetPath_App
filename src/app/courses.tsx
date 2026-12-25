import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import courses from '@/data/courses.json';
import { Body, Button, Card, Field, Heading, Page, SectionTitle, useThemeColors } from '@/components/ui';
import { theme } from '@/constants/theme';

type Course = (typeof courses)[number];
type Force = Course['force'];
type ForceFilter = Force | 'All';

const forceFilters: ForceFilter[] = ['All', 'Army', 'Navy', 'Air Force'];

function isForce(value: string | undefined): value is Force {
  return value === 'Army' || value === 'Navy' || value === 'Air Force';
}

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function CoursesScreen() {
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ force?: string; entryType?: string }>();
  const requestedForce = firstParam(params.force);
  const requestedEntry = firstParam(params.entryType);
  const [query, setQuery] = useState('');
  const [selectedForce, setSelectedForce] = useState<ForceFilter>(
    isForce(requestedForce) ? requestedForce : 'All',
  );
  const [selectedEntry, setSelectedEntry] = useState(requestedEntry ?? 'All');
  const [courseList, setCourseList] = useState<Course[]>(courses);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const entryTypes = useMemo(
    () => [
      'All',
      ...new Set(
        courseList
          .filter((course) => selectedForce === 'All' || course.force === selectedForce)
          .map((course) => course.entryType),
      ),
    ],
    [courseList, selectedForce],
  );

  const visibleCourses = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return courseList.filter((course) => {
      const matchesForce = selectedForce === 'All' || course.force === selectedForce;
      const matchesEntry = selectedEntry === 'All' || course.entryType === selectedEntry;
      const matchesQuery =
        !search ||
        `${course.title} ${course.force} ${course.entryType}`.toLocaleLowerCase().includes(search);
      return matchesForce && matchesEntry && matchesQuery;
    });
  }, [courseList, query, selectedEntry, selectedForce]);

  async function refreshCourses() {
    setRefreshing(true);
    setLoading(true);
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 250));
      setCourseList([...courses]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function chooseForce(force: ForceFilter) {
    setSelectedForce(force);
    setSelectedEntry('All');
  }

  function clearFilters() {
    setQuery('');
    setSelectedForce('All');
    setSelectedEntry('All');
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.keyboard}>
      <Page refreshing={refreshing} onRefresh={() => void refreshCourses()}>
        <Button
          label="Back"
          accessibilityLabel="Go back from Courses"
          onPress={() => router.back()}
          variant="secondary"
        />
        <Heading>Courses</Heading>
        <Body>Find a preparation course for your entry pathway.</Body>

        <Field
          accessibilityLabel="Search courses"
          autoCapitalize="none"
          label="Search courses"
          onChangeText={setQuery}
          placeholder="Search by course or entry type"
          returnKeyType="search"
          value={query}
        />

        <SectionTitle>Force</SectionTitle>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {forceFilters.map((force) => {
            const selected = force === selectedForce;
            return (
              <Pressable
                key={force}
                accessibilityRole="button"
                accessibilityLabel={`Filter by ${force}`}
                accessibilityState={{ selected }}
                onPress={() => chooseForce(force)}
                style={({ pressed }) => [
                  styles.chip,
                  { backgroundColor: selected ? colors.green : colors.surface, borderColor: selected ? colors.green : colors.border },
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.chipText, { color: selected ? colors.white : colors.navy }]}>{force}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <SectionTitle>Entry type</SectionTitle>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {entryTypes.map((entryType, index) => {
            const value = index === 0 ? 'All' : entryType;
            const label = value === 'All' ? 'All entry types' : value;
            const selected = selectedEntry === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityLabel={`Filter by ${label}`}
                accessibilityState={{ selected }}
                onPress={() => setSelectedEntry(value)}
                style={({ pressed }) => [
                  styles.chip,
                  { backgroundColor: selected ? colors.green : colors.surface, borderColor: selected ? colors.green : colors.border },
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.chipText, { color: selected ? colors.white : colors.navy }]}>{label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <View accessibilityLiveRegion="polite" style={styles.loading}>
            <ActivityIndicator color={theme.colors.green} />
            <Body>Loading courses...</Body>
          </View>
        ) : visibleCourses.length === 0 ? (
          <Card style={styles.emptyState}>
            <SectionTitle>No courses found</SectionTitle>
            <Body>Try a different search or clear the selected filters.</Body>
            <Button label="Clear filters" onPress={clearFilters} variant="secondary" />
          </Card>
        ) : (
          visibleCourses.map((course) => (
            <Card key={course.id} style={styles.courseCard}>
              <SectionTitle>{course.title}</SectionTitle>
              <View style={[styles.badge, { backgroundColor: colors.greenDark }]}>
                <Text style={[styles.badgeText, { color: colors.white }]}>{course.force}</Text>
              </View>
              <Body>Duration: {course.duration}</Body>
              <Body>Fee: PKR {course.fee.toLocaleString()}</Body>
              <Button
                label="View details"
                accessibilityLabel={`View details for ${course.title}`}
                onPress={() =>
                  router.push({ pathname: '/course-details', params: { id: course.id } })
                }
                variant="secondary"
              />
            </Card>
          ))
        )}
      </Page>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  chips: { gap: 8, paddingRight: 20 },
  chip: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
  },
  chipText: { fontFamily: theme.font.semibold, fontSize: 16 },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  badgeText: { fontFamily: theme.font.semibold, fontSize: 16 },
  courseCard: { gap: 10 },
  emptyState: { alignItems: 'flex-start' },
  loading: { alignItems: 'center', flexDirection: 'row', gap: 12, justifyContent: 'center', padding: 18 },
  pressed: { opacity: 0.78 },
});
