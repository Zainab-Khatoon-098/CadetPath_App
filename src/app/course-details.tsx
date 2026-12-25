import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import courses from '@/data/courses.json';
import entries from '@/data/entries.json';
import { Body, Button, Card, Heading, Page, SectionTitle, useThemeColors } from '@/components/ui';
import { theme } from '@/constants/theme';

const FAVORITES_KEY = 'cadetpath.favoriteCourses';

function isForce(value: string): value is keyof typeof entries {
  return value === 'Army' || value === 'Navy' || value === 'Air Force';
}

function parseFavoriteIds(saved: string | null): string[] {
  if (!saved) return [];
  const parsed: unknown = JSON.parse(saved);
  if (!Array.isArray(parsed) || !parsed.every((id) => typeof id === 'string')) {
    throw new Error('Saved course favorites are not valid.');
  }
  return parsed;
}

export default function CourseDetailsScreen() {
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const course = courses.find((item) => item.id === id);
  const [favorite, setFavorite] = useState(false);
  const [favoriteLoading, setFavoriteLoading] = useState(true);
  const [favoriteError, setFavoriteError] = useState('');
  const branch = course && isForce(course.force)
    ? entries[course.force].find((entry) => entry.title === course.entryType)
    : undefined;

  useEffect(() => {
    let active = true;
    if (!course) return;

    AsyncStorage.getItem(FAVORITES_KEY)
      .then((saved) => {
        if (active) {
          setFavorite(parseFavoriteIds(saved).includes(course.id));
          setFavoriteError('');
        }
      })
      .catch((error: unknown) => {
        console.error('Unable to load favorite courses.', error);
        if (active) setFavoriteError('Unable to load saved favorites.');
      })
      .finally(() => {
        if (active) setFavoriteLoading(false);
      });

    return () => {
      active = false;
    };
  }, [course]);

  async function toggleFavorite() {
    if (!course) return;
    setFavoriteLoading(true);
    setFavoriteError('');
    try {
      const ids = parseFavoriteIds(await AsyncStorage.getItem(FAVORITES_KEY));
      const nextIds = favorite
        ? ids.filter((savedId) => savedId !== course.id)
        : [...new Set([...ids, course.id])];
      await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(nextIds));
      setFavorite(!favorite);
    } catch (error) {
      console.error('Unable to update favorite courses.', error);
      setFavoriteError('Unable to save this favorite. Please try again.');
    } finally {
      setFavoriteLoading(false);
    }
  }

  if (!course) {
    return (
      <Page>
        <Button label="Back" accessibilityLabel="Go back from course details" onPress={() => router.back()} variant="secondary" />
        <Heading>Course not found</Heading>
        <Body>Choose a course from the course list.</Body>
      </Page>
    );
  }

  return (
    <Page
      footer={
        <Button
          label="Apply now"
          accessibilityLabel={`Apply now for ${course.title}`}
          onPress={() =>
            router.push({
              pathname: '/admission-form',
              params: { courseId: course.id, course: course.title },
            })
          }
        />
      }>
      <Button
        label="Back to courses"
        accessibilityLabel="Go back to courses"
        onPress={() => router.back()}
        variant="secondary"
      />
      <View style={styles.titleRow}>
        <Heading>{course.title}</Heading>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favorite ? `Remove ${course.title} from favorites` : `Add ${course.title} to favorites`}
          accessibilityState={{ selected: favorite, disabled: favoriteLoading }}
          disabled={favoriteLoading}
          onPress={() => void toggleFavorite()}
          style={({ pressed }) => [styles.favoriteButton, pressed && styles.pressed]}>
          {favoriteLoading ? (
            <Ionicons name="heart-outline" size={26} color={colors.muted} />
          ) : (
            <Ionicons
              name={favorite ? 'heart' : 'heart-outline'}
              size={26}
              color={favorite ? colors.danger : colors.green}
            />
          )}
        </Pressable>
      </View>
      <View style={styles.badges}>
        <Text style={[styles.forceBadge, { backgroundColor: colors.greenDark, color: colors.white }]}>{course.force}</Text>
        <Text style={[styles.entryBadge, { backgroundColor: colors.selectedSurface, color: colors.greenDark }]}>{course.entryType}</Text>
      </View>
      {favoriteError ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{favoriteError}</Text> : null}
      <Card>
        <SectionTitle>Course details</SectionTitle>
        <Body>Duration: {course.duration}</Body>
        <Body>Fee: PKR {course.fee.toLocaleString()}</Body>
      </Card>
      <Card>
        <SectionTitle>Syllabus</SectionTitle>
        {course.syllabus.map((topic) => <Body key={topic}>• {topic}</Body>)}
      </Card>
      <Card>
        <SectionTitle>Instructor</SectionTitle>
        <Body>{course.instructor}</Body>
        <Body>Rank: {course.instructorTitle}</Body>
      </Card>
      <Card>
        <SectionTitle>Requirements</SectionTitle>
        {branch ? (
          <>
            <Body>Eligibility: {branch.eligibility}</Body>
            <Body>Age range: {branch.ageRange}</Body>
            <Body>Education: {branch.educationRequirement}</Body>
          </>
        ) : (
          <Body>Check the current entry requirements before applying.</Body>
        )}
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  titleRow: { alignItems: 'center', flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  favoriteButton: {
    alignItems: 'center',
    borderColor: theme.colors.border,
    borderRadius: 14,
    borderWidth: 1,
    height: 50,
    justifyContent: 'center',
    width: 50,
  },
  pressed: { opacity: 0.75 },
  badges: { alignItems: 'flex-start', flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  forceBadge: {
    borderRadius: 18,
    fontFamily: theme.font.semibold,
    fontSize: 16,
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  entryBadge: {
    borderRadius: 18,
    fontFamily: theme.font.semibold,
    fontSize: 16,
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  error: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
});
