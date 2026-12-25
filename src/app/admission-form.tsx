import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import courses from '@/data/courses.json';
import entries from '@/data/entries.json';
import { useAuth } from '@/components/auth-provider';
import { Body, Button, Card, Field, Heading, Page, SectionTitle, useThemeColors } from '@/components/ui';
import { theme } from '@/constants/theme';

type Force = keyof typeof entries;

type FormData = {
  fullName: string;
  cnic: string;
  dateOfBirth: string;
  city: string;
  degree: string;
  marks: string;
  institute: string;
  passingYear: string;
  force: Force | '';
  entryType: string;
  courseId: string;
};

type Errors = Partial<Record<keyof FormData, string>>;

const forces: Force[] = ['Army', 'Navy', 'Air Force'];

function isForce(value: string): value is Force {
  return value === 'Army' || value === 'Navy' || value === 'Air Force';
}

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function stringValue(value: unknown, fallback: string) {
  return typeof value === 'string' ? value : fallback;
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const today = new Date();
  return (
    year >= 1900 &&
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day &&
    date <= today
  );
}

export default function AdmissionFormScreen() {
  const { user, ready } = useAuth();
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ courseId?: string; course?: string }>();
  const courseIdParam = firstParam(params.courseId);
  const courseParam = firstParam(params.course);

  const [step, setStep] = useState(1);
  const [loadedDraft, setLoadedDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [draftError, setDraftError] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [form, setForm] = useState<FormData>({
    fullName: '',
    cnic: '',
    dateOfBirth: '',
    city: '',
    degree: '',
    marks: '',
    institute: '',
    passingYear: '',
    force: '',
    entryType: '',
    courseId: '',
  });

  const draftKey = user ? `cadetpath.admissionDraft.${encodeURIComponent(user.email)}` : '';
  const applicationsKey = user ? `cadetpath.applications.${encodeURIComponent(user.email)}` : '';

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    let active = true;
    async function loadDraft() {
      try {
        const currentUser = user!;
        const saved = await AsyncStorage.getItem(draftKey);
        let restored: Partial<FormData> = {};
        if (saved) {
          const parsed: unknown = JSON.parse(saved);
          if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
            throw new Error('Saved admission progress is not valid.');
          }
          restored = parsed as Partial<FormData>;
        }

        if (active) {
          let next: FormData = {
            fullName: stringValue(restored.fullName, currentUser.name),
            cnic: stringValue(restored.cnic, ''),
            dateOfBirth: stringValue(restored.dateOfBirth, ''),
            city: stringValue(restored.city, ''),
            degree: stringValue(restored.degree, ''),
            marks: stringValue(restored.marks, ''),
            institute: stringValue(restored.institute, ''),
            passingYear: stringValue(restored.passingYear, ''),
            force: restored.force && isForce(restored.force) ? restored.force : '',
            entryType: stringValue(restored.entryType, ''),
            courseId: stringValue(restored.courseId, ''),
          };
          const matchedCourse = courses.find(
            (course) => course.id === courseIdParam || course.title === courseParam,
          );
          if (matchedCourse && isForce(matchedCourse.force)) {
            next = {
              ...next,
              force: matchedCourse.force,
              entryType: matchedCourse.entryType,
              courseId: matchedCourse.id,
            };
          }
          setForm(next);
          setLoadedDraft(true);
        }
      } catch (error) {
        console.error('Unable to restore admission progress.', error);
        if (active) {
          setForm((current) => ({ ...current, fullName: user!.name }));
          setDraftError('Saved progress could not be restored. You can continue with a new form.');
          setLoadedDraft(true);
        }
      }
    }
    void loadDraft();
    return () => {
      active = false;
    };
  }, [ready, user, draftKey, courseIdParam, courseParam]);

  useEffect(() => {
    if (!loadedDraft || !user) return;
    AsyncStorage.setItem(draftKey, JSON.stringify(form))
      .then(() => setDraftError(''))
      .catch((error: unknown) => {
        console.error('Unable to save admission progress.', error);
        setDraftError('Unable to save your progress. Keep this screen open until it is resolved.');
      });
  }, [form, loadedDraft, user, draftKey]);

  const entryTypes = useMemo(() => {
    if (!form.force) return [];
    return entries[form.force].map((entry) => entry.title);
  }, [form.force]);

  const availableCourses = useMemo(
    () =>
      form.force && form.entryType
        ? courses.filter(
            (course) => course.force === form.force && course.entryType === form.entryType,
          )
        : [],
    [form.force, form.entryType],
  );

  function updateField<K extends keyof FormData>(key: K, value: FormData[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function validateStep(): Errors {
    const next: Errors = {};
    if (step === 1) {
      if (!form.fullName.trim()) next.fullName = 'Full name is required.';
      if (!/^\d{5}-\d{7}-\d$/.test(form.cnic.trim()))
        next.cnic = 'Enter CNIC in the format 12345-1234567-1.';
      if (!validDate(form.dateOfBirth.trim()))
        next.dateOfBirth = 'Enter a valid date of birth in YYYY-MM-DD format.';
      if (!form.city.trim()) next.city = 'City is required.';
    } else if (step === 2) {
      if (!form.degree.trim()) next.degree = 'Last degree is required.';
      if (!form.marks.trim()) next.marks = 'Marks or grade is required.';
      else if (!Number.isFinite(Number(form.marks)) || Number(form.marks) < 0)
        next.marks = 'Marks must be a valid number.';
      if (!form.institute.trim()) next.institute = 'Institute is required.';
      if (!/^\d{4}$/.test(form.passingYear.trim()))
        next.passingYear = 'Enter a valid four-digit passing year.';
    } else if (step === 3) {
      if (!form.force) next.force = 'Select a force.';
      if (!form.entryType) next.entryType = 'Select an entry type.';
      if (!form.courseId) next.courseId = 'Select a course.';
    }
    return next;
  }

  function goNext() {
    const nextErrors = validateStep();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) setStep((current) => Math.min(4, current + 1));
  }

  function chooseForce(force: Force) {
    setForm((current) => ({ ...current, force, entryType: '', courseId: '' }));
    setErrors((current) => ({ ...current, force: undefined, entryType: undefined, courseId: undefined }));
  }

  function chooseEntry(entryType: string) {
    setForm((current) => ({ ...current, entryType, courseId: '' }));
    setErrors((current) => ({ ...current, entryType: undefined, courseId: undefined }));
  }

  async function submitApplication() {
    if (!user) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const savedApplications = await AsyncStorage.getItem(applicationsKey);
      let applications: { applicationId: string }[] = [];
      if (savedApplications) {
        const parsed: unknown = JSON.parse(savedApplications);
        if (!Array.isArray(parsed)) throw new Error('Saved applications are not valid.');
        applications = parsed as { applicationId: string }[];
      }

      const year = new Date().getFullYear();
      const sequence = applications.reduce((maximum, application) => {
        const match = /^CP-\d{4}-(\d{4})$/.exec(application.applicationId);
        return match ? Math.max(maximum, Number(match[1])) : maximum;
      }, applications.length);
      const applicationId = `CP-${year}-${String(sequence + 1).padStart(4, '0')}`;
      const applicationDate = new Date().toISOString();
      const selectedCourse = courses.find((course) => course.id === form.courseId);
      const application = {
        applicationId,
        applicationDate,
        courseTitle: selectedCourse?.title ?? form.courseId,
        ...form,
      };

      await AsyncStorage.setItem(applicationsKey, JSON.stringify([...applications, application]));
      await AsyncStorage.removeItem(draftKey);
      router.replace({
        pathname: '/payment',
        params: { applicationId, applicationDate, course: application.courseTitle },
      });
    } catch (error) {
      console.error('Unable to submit admission application.', error);
      setSubmitError('Unable to submit the application. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!ready || (ready && user && !loadedDraft)) {
    return (
      <Page>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.green} />
          <Body>Loading admission form...</Body>
        </View>
      </Page>
    );
  }
  if (!user) return null;

  const selectedCourse = courses.find((course) => course.id === form.courseId);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.keyboard}>
      <Page
        footer={
          <View style={styles.footerButtons}>
            {step > 1 ? (
              <View style={styles.footerButton}>
                <Button
                  label="Back"
                  accessibilityLabel="Go to the previous admission form step"
                  onPress={() => setStep((current) => current - 1)}
                  variant="secondary"
                  disabled={submitting}
                />
              </View>
            ) : null}
            <View style={styles.footerButton}>
              {step < 4 ? (
                <Button
                  label="Next"
                  accessibilityLabel="Validate and go to the next admission form step"
                  onPress={goNext}
                />
              ) : (
                <Button
                  label="Submit application"
                  accessibilityLabel="Submit the admission application"
                  onPress={() => void submitApplication()}
                  loading={submitting}
                />
              )}
            </View>
          </View>
        }>
        <Button
          label="Close"
          accessibilityLabel="Close admission form"
          onPress={() => router.back()}
          variant="secondary"
        />
        <Heading>Admission Form</Heading>
        {draftError ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{draftError}</Text> : null}
        <Text style={[styles.stepText, { color: colors.greenDark }]}>Step {step} of 4</Text>
        <View accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: 4, now: step }} style={styles.progress}>
          {[1, 2, 3, 4].map((item) => (
            <View key={item} style={[styles.progressSegment, { backgroundColor: item <= step ? colors.green : colors.border }]} />
          ))}
        </View>

        {step === 1 ? (
          <Card>
            <SectionTitle>Personal Information</SectionTitle>
            <Field
              label="Full name"
              accessibilityLabel="Full name"
              hint="Enter your name as it appears on your documents."
              value={form.fullName}
              onChangeText={(value) => updateField('fullName', value)}
              error={errors.fullName}
              returnKeyType="next"
            />
            <Field
              label="CNIC"
              accessibilityLabel="CNIC"
              hint="Example: 12345-1234567-1"
              value={form.cnic}
              onChangeText={(value) => updateField('cnic', value)}
              error={errors.cnic}
              keyboardType="number-pad"
              autoComplete="off"
              returnKeyType="next"
            />
            <Field
              label="Date of birth"
              accessibilityLabel="Date of birth"
              hint="Use YYYY-MM-DD, for example 2002-05-18."
              value={form.dateOfBirth}
              onChangeText={(value) => updateField('dateOfBirth', value)}
              error={errors.dateOfBirth}
              keyboardType="numbers-and-punctuation"
              returnKeyType="next"
            />
            <Field
              label="City"
              accessibilityLabel="City"
              hint="Enter the city where you currently live."
              value={form.city}
              onChangeText={(value) => updateField('city', value)}
              error={errors.city}
              returnKeyType="done"
            />
          </Card>
        ) : null}

        {step === 2 ? (
          <Card>
            <SectionTitle>Education</SectionTitle>
            <Field
              label="Last degree"
              accessibilityLabel="Last degree"
              hint="For example: Intermediate, FSc, BSc or LLB."
              value={form.degree}
              onChangeText={(value) => updateField('degree', value)}
              error={errors.degree}
              returnKeyType="next"
            />
            <Field
              label="Marks or grade"
              accessibilityLabel="Marks or grade"
              hint="Enter a number, for example 780."
              value={form.marks}
              onChangeText={(value) => updateField('marks', value)}
              error={errors.marks}
              keyboardType="decimal-pad"
              returnKeyType="next"
            />
            <Field
              label="Institute"
              accessibilityLabel="Institute"
              hint="Enter the full name of your school or college."
              value={form.institute}
              onChangeText={(value) => updateField('institute', value)}
              error={errors.institute}
              returnKeyType="next"
            />
            <Field
              label="Passing year"
              accessibilityLabel="Passing year"
              hint="Enter a four-digit year, for example 2025."
              value={form.passingYear}
              onChangeText={(value) => updateField('passingYear', value)}
              error={errors.passingYear}
              keyboardType="number-pad"
              returnKeyType="done"
            />
          </Card>
        ) : null}

        {step === 3 ? (
          <Card>
            <SectionTitle>Course Choice</SectionTitle>
            <Text style={[styles.choiceLabel, { color: colors.navy }]}>Force</Text>
            <View style={styles.choiceGrid}>
              {forces.map((force) => (
                <Pressable
                  key={force}
                  accessibilityRole="radio"
                  accessibilityLabel={`Select ${force} force`}
                  accessibilityState={{ selected: form.force === force }}
                  onPress={() => chooseForce(force)}
                  style={({ pressed }) => [
                    styles.choice,
                    { backgroundColor: form.force === force ? colors.green : colors.surface, borderColor: form.force === force ? colors.green : colors.border },
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[styles.choiceText, { color: form.force === force ? colors.white : colors.navy }]}>{force}</Text>
                </Pressable>
              ))}
            </View>
            {errors.force ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{errors.force}</Text> : null}

            {form.force ? (
              <>
                <Text style={[styles.choiceLabel, { color: colors.navy }]}>Entry type</Text>
                {entryTypes.map((entryType) => (
                  <Pressable
                    key={entryType}
                    accessibilityRole="radio"
                    accessibilityLabel={`Select ${entryType} entry type`}
                    accessibilityState={{ selected: form.entryType === entryType }}
                    onPress={() => chooseEntry(entryType)}
                    style={({ pressed }) => [
                      styles.option,
                      { backgroundColor: form.entryType === entryType ? colors.selectedSurface : colors.surface, borderColor: form.entryType === entryType ? colors.green : colors.border },
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[styles.optionText, { color: form.entryType === entryType ? colors.greenDark : colors.navy }]}>{entryType}</Text>
                  </Pressable>
                ))}
                {errors.entryType ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{errors.entryType}</Text> : null}
              </>
            ) : null}

            {form.entryType ? (
              <>
                <Text style={[styles.choiceLabel, { color: colors.navy }]}>Course</Text>
                {availableCourses.map((course) => (
                  <Pressable
                    key={course.id}
                    accessibilityRole="radio"
                    accessibilityLabel={`Select ${course.title} course`}
                    accessibilityState={{ selected: form.courseId === course.id }}
                    onPress={() => {
                      updateField('courseId', course.id);
                    }}
                    style={({ pressed }) => [
                      styles.option,
                      { backgroundColor: form.courseId === course.id ? colors.selectedSurface : colors.surface, borderColor: form.courseId === course.id ? colors.green : colors.border },
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[styles.optionText, { color: form.courseId === course.id ? colors.greenDark : colors.navy }]}>
                      {course.title}
                    </Text>
                    <Text style={[styles.optionMeta, { color: colors.muted }]}>Fee: PKR {course.fee.toLocaleString()}</Text>
                  </Pressable>
                ))}
                {availableCourses.length === 0 ? (
                  <Text style={[styles.hint, { color: colors.muted }]}>No course is available for this entry type.</Text>
                ) : null}
                {errors.courseId ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{errors.courseId}</Text> : null}
              </>
            ) : null}
          </Card>
        ) : null}

        {step === 4 ? (
          <>
            <Card>
              <View style={styles.reviewHeading}>
                <SectionTitle>Personal Information</SectionTitle>
                <Pressable accessibilityRole="button" accessibilityLabel="Edit personal information" onPress={() => setStep(1)} style={({ pressed }) => [styles.editLink, pressed && styles.pressed]}>
                  <Text style={[styles.editText, { color: colors.greenDark }]}>Edit</Text>
                </Pressable>
              </View>
              <Body>Full name: {form.fullName}</Body>
              <Body>CNIC: {form.cnic}</Body>
              <Body>Date of birth: {form.dateOfBirth}</Body>
              <Body>City: {form.city}</Body>
            </Card>
            <Card>
              <View style={styles.reviewHeading}>
                <SectionTitle>Education</SectionTitle>
                <Pressable accessibilityRole="button" accessibilityLabel="Edit education" onPress={() => setStep(2)} style={({ pressed }) => [styles.editLink, pressed && styles.pressed]}>
                  <Text style={[styles.editText, { color: colors.greenDark }]}>Edit</Text>
                </Pressable>
              </View>
              <Body>Last degree: {form.degree}</Body>
              <Body>Marks or grade: {form.marks}</Body>
              <Body>Institute: {form.institute}</Body>
              <Body>Passing year: {form.passingYear}</Body>
            </Card>
            <Card>
              <View style={styles.reviewHeading}>
                <SectionTitle>Course Choice</SectionTitle>
                <Pressable accessibilityRole="button" accessibilityLabel="Edit course choice" onPress={() => setStep(3)} style={({ pressed }) => [styles.editLink, pressed && styles.pressed]}>
                  <Text style={[styles.editText, { color: colors.greenDark }]}>Edit</Text>
                </Pressable>
              </View>
              <Body>Force: {form.force}</Body>
              <Body>Entry type: {form.entryType}</Body>
              <Body>Course: {selectedCourse?.title ?? 'Not selected'}</Body>
            </Card>
            {submitError ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{submitError}</Text> : null}
          </>
        ) : null}
      </Page>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  loading: { alignItems: 'center', flexDirection: 'row', gap: 12, justifyContent: 'center', paddingVertical: 40 },
  stepText: { fontFamily: theme.font.semibold, fontSize: 18 },
  progress: { flexDirection: 'row', gap: 8 },
  progressSegment: { borderRadius: 4, flex: 1, height: 8 },
  footerButtons: { flexDirection: 'row', gap: 10, paddingBottom: 12 },
  footerButton: { flex: 1 },
  choiceLabel: { color: theme.colors.navy, fontFamily: theme.font.semibold, fontSize: 18, marginTop: 4 },
  choiceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
  },
  choiceText: { fontFamily: theme.font.semibold, fontSize: 16 },
  option: {
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    padding: 12,
  },
  optionText: { fontFamily: theme.font.semibold, fontSize: 16, lineHeight: 24 },
  optionMeta: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24, marginTop: 3 },
  hint: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
  error: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
  reviewHeading: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  editLink: { justifyContent: 'center', minHeight: 48, paddingHorizontal: 8 },
  editText: { fontFamily: theme.font.semibold, fontSize: 16 },
  pressed: { opacity: 0.78 },
});
