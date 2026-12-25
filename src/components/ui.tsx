import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewProps,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useCallback, useRef, useState } from 'react';

import { useAuth } from '@/components/auth-provider';
import { darkColors, theme } from '@/constants/theme';

export function useThemeColors() {
  const { preferences } = useAuth();
  return preferences.colorScheme === 'Dark' ? darkColors : theme.colors;
}

export function Page({
  children,
  style,
  refreshing = false,
  onRefresh,
  footer,
}: React.PropsWithChildren<{
  style?: ViewProps['style'];
  refreshing?: boolean;
  onRefresh?: () => void;
  footer?: React.ReactNode;
}>) {
  const colors = useThemeColors();
  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.pageContainer}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.page, style]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.green}
                colors={[colors.green]}
              />
            ) : undefined
          }>
          {children}
        </ScrollView>
        {footer ? (
          <View style={[styles.stickyFooter, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
            {footer}
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

export function Heading({ children }: React.PropsWithChildren) {
  const colors = useThemeColors();
  return (
    <Text style={[styles.heading, { color: colors.navy }]}>
      {children}
    </Text>
  );
}

export function Subheading({ children }: React.PropsWithChildren) {
  const colors = useThemeColors();
  return (
    <Text style={[styles.subheading, { color: colors.navy }]}>
      {children}
    </Text>
  );
}

export function Body({ children, style }: React.PropsWithChildren<{ style?: object }>) {
  const colors = useThemeColors();
  return <Text style={[styles.body, { color: colors.text }, style]}>{children}</Text>;
}

export function Card({ children, style }: React.PropsWithChildren<{ style?: object }>) {
  const colors = useThemeColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>
      {children}
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'text';
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const colors = useThemeColors();
  const foreground = variant === 'primary' ? colors.white : colors.greenDark;
  const background = variant === 'primary' ? colors.green : colors.white;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled || loading}
      onPress={onPress}
      accessibilityState={{ disabled: disabled || loading }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, borderColor: colors.green },
        variant === 'text' && styles.textButton,
        variant !== 'primary' && styles.secondaryButton,
        (disabled || loading) && styles.disabled,
        pressed && !disabled && !loading && styles.pressed,
      ]}>
      {loading ? <ActivityIndicator color={foreground} /> : <Text style={[styles.buttonText, { color: foreground }]}>{label}</Text>}
    </Pressable>
  );
}

export function Field({
  label,
  error,
  hint,
  accessibilityLabel,
  ...props
}: TextInputProps & { label: string; error?: string; hint?: string; accessibilityLabel: string }) {
  const colors = useThemeColors();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.navy }]}>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="text"
        placeholderTextColor={colors.muted}
        style={[
          styles.input,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            color: colors.text,
          },
          props.style,
        ]}
      />
      {hint ? <Text style={[styles.hint, { color: colors.muted }]}>{hint}</Text> : null}
      {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

export function SectionTitle({ children }: React.PropsWithChildren) {
  const colors = useThemeColors();
  return (
    <Text style={[styles.sectionTitle, { color: colors.navy }]}>
      {children}
    </Text>
  );
}

export const selectionStages = ['Initial Test', 'ISSB', 'Medical', 'Final Merit'] as const;
export type SelectionStage = (typeof selectionStages)[number];

type SelectionProgress = {
  clearedStages: SelectionStage[];
  currentStage: SelectionStage | null;
  loading: boolean;
  saving: boolean;
  error: string;
  notice: string;
  clearCurrentStage: () => Promise<boolean>;
  undoLastChange: () => Promise<boolean>;
  startOver: () => Promise<boolean>;
};

function selectionProgressKey(email: string) {
  return `cadetpath.selectionStages.${encodeURIComponent(email.trim().toLowerCase())}`;
}

function getCurrentStage(clearedStages: SelectionStage[]): SelectionStage | null {
  return selectionStages[clearedStages.length] ?? null;
}

export function useSelectionProgress(email: string): SelectionProgress {
  const [clearedStages, setClearedStages] = useState<SelectionStage[]>([]);
  const [lastChange, setLastChange] = useState<SelectionStage[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const savingRef = useRef(false);
  const storageKey = selectionProgressKey(email);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setError('');
      setNotice('');
      setLastChange(null);
      if (!email) {
        setClearedStages([]);
        setLoading(false);
        return () => {
          active = false;
        };
      }
      AsyncStorage.getItem(storageKey)
        .then((saved) => {
          if (!active) return;
          if (!saved) {
            setClearedStages([]);
            return;
          }
          const parsed: unknown = JSON.parse(saved);
          if (
            !Array.isArray(parsed)
            || parsed.some((stage, index) => stage !== selectionStages[index])
          ) {
            throw new Error('Saved selection stage progress is not valid.');
          }
          setClearedStages(parsed as SelectionStage[]);
        })
        .catch((caught: unknown) => {
          console.error('Unable to load selection stage progress.', caught);
          if (active) {
            setClearedStages([]);
            setError('Unable to load selection stage progress right now.');
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [email, storageKey]),
  );

  const saveProgress = useCallback(async (nextStages: SelectionStage[], successNotice: string): Promise<boolean> => {
    if (savingRef.current) return false;
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(nextStages));
      setLastChange(clearedStages);
      setClearedStages(nextStages);
      setNotice(successNotice);
      return true;
    } catch (caught) {
      console.error('Unable to save selection stage progress.', caught);
      setError('Unable to save this stage update. Please try again.');
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [clearedStages, storageKey]);

  const clearCurrentStage = useCallback(async () => {
    const currentStage = getCurrentStage(clearedStages);
    if (!currentStage || loading) return false;
    return saveProgress([...clearedStages, currentStage], 'Stage updated');
  }, [clearedStages, loading, saveProgress]);

  const undoLastChange = useCallback(async () => {
    if (!lastChange || savingRef.current) return false;
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(lastChange));
      setClearedStages(lastChange);
      setLastChange(null);
      setNotice('Stage update undone');
      return true;
    } catch (caught) {
      console.error('Unable to undo selection stage progress.', caught);
      setError('Unable to undo this stage update. Please try again.');
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [lastChange, storageKey]);

  const startOver = useCallback(async () => {
    if (loading) return false;
    return saveProgress([], 'Progress reset');
  }, [loading, saveProgress]);

  return {
    clearedStages,
    currentStage: getCurrentStage(clearedStages),
    loading,
    saving,
    error,
    notice,
    clearCurrentStage,
    undoLastChange,
    startOver,
  };
}

const stageDetails: Record<SelectionStage, { description: string; tips: string[] }> = {
  'Initial Test': {
    description: 'Build a strong foundation for the written and aptitude assessments.',
    tips: ['Review core subject concepts each day.', 'Practise timed questions and review mistakes.', 'Sleep well and arrive early on test day.'],
  },
  ISSB: {
    description: 'Prepare to show your reasoning, communication and teamwork.',
    tips: ['Share your ideas clearly and confidently.', 'Listen carefully and contribute constructively in groups.', 'Reflect on your strengths and areas to improve.'],
  },
  Medical: {
    description: 'Be ready for the medical assessment and bring the requested records.',
    tips: ['Read the official medical instructions in advance.', 'Bring identification and any requested reports.', 'Ask the admissions team about requirements you are unsure of.'],
  },
  'Final Merit': {
    description: 'Follow your application status and prepare for the final selection update.',
    tips: ['Check official messages and deadlines regularly.', 'Keep your contact and application details up to date.', 'Follow the next steps shared by the admissions team.'],
  },
};

export function SelectionStageTracker({ progress }: { progress: SelectionProgress }) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const [selectedStage, setSelectedStage] = useState<SelectionStage | null>(null);
  const [confirmation, setConfirmation] = useState<'clear' | 'restart' | null>(null);

  const closeDetails = () => {
    setSelectedStage(null);
    setConfirmation(null);
  };

  const openRelatedResources = () => {
    const route = selectedStage === 'Initial Test' ? '/(tabs)/tests' : '/courses';
    closeDetails();
    router.push(route);
  };

  const confirmAction = async () => {
    let updated = false;
    if (confirmation === 'clear') {
      updated = await progress.clearCurrentStage();
    } else if (confirmation === 'restart') {
      updated = await progress.startOver();
    }
    if (updated) {
      if (confirmation === 'clear') setSelectedStage(null);
      setConfirmation(null);
    }
  };

  return (
    <>
      <Card>
        {selectionStages.map((stage, index) => {
          const cleared = index < progress.clearedStages.length;
          const current = !progress.loading && index === progress.clearedStages.length && progress.currentStage !== null;
          const status = progress.loading ? 'Loading' : cleared ? 'Cleared' : current ? 'Current' : 'Upcoming';
          return (
            <Pressable
              key={stage}
              accessibilityRole="button"
              accessibilityLabel={`${stage}, ${status}. View stage details`}
              accessibilityState={{ selected: current }}
              onPress={() => {
                setSelectedStage(stage);
                setConfirmation(null);
              }}
              style={({ pressed }) => [
                styles.stageRow,
                { borderColor: cleared ? colors.success : current ? colors.green : colors.border },
                cleared && { backgroundColor: colors.successSurface },
                current && { backgroundColor: colors.selectedSurface },
                !cleared && !current && styles.upcomingStage,
                pressed && styles.pressed,
              ]}>
              <View
                style={[
                  styles.stageIcon,
                  { backgroundColor: cleared ? colors.success : current ? colors.green : colors.background },
                  !cleared && !current && { borderColor: colors.border, borderWidth: 1 },
                ]}>
                {cleared ? (
                  <Ionicons name="checkmark" size={20} color={colors.white} />
                ) : (
                  <Text style={[styles.stageNumber, { color: current ? colors.white : colors.muted }]}>{index + 1}</Text>
                )}
              </View>
              <View style={styles.stageCopy}>
                <Text style={[styles.stageName, { color: colors.navy }]}>{stage}</Text>
                <Text style={[styles.stageStatus, { color: cleared ? colors.success : current ? colors.green : colors.muted }]}>{status}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </Pressable>
          );
        })}
        {progress.loading ? <Body>Loading your selection progress…</Body> : null}
        {!progress.currentStage && !progress.loading ? (
          <View style={[styles.congratulations, { backgroundColor: colors.successSurface }]}>
            <Text style={[styles.congratulationsText, { color: colors.success }]}>
              Congratulations! You have cleared all four selection stages.
            </Text>
            <Button
              label="Start over"
              accessibilityLabel="Start selection stage progress over"
              onPress={() => {
                setSelectedStage(null);
                setConfirmation('restart');
              }}
              variant="secondary"
            />
          </View>
        ) : null}
        {progress.error ? (
          <Text accessibilityRole="alert" style={[styles.progressError, { color: colors.danger }]}>{progress.error}</Text>
        ) : null}
        {progress.notice ? (
          <View style={[styles.progressNotice, { backgroundColor: colors.successSurface }]}>
            <Text accessibilityRole="alert" style={[styles.progressNoticeText, { color: colors.success }]}>{progress.notice}</Text>
            {progress.notice !== 'Stage update undone' && progress.notice !== 'Progress reset' && progress.clearedStages.length > 0 ? (
              <Button
                label="Undo"
                accessibilityLabel="Undo the last selection stage update"
                onPress={() => void progress.undoLastChange()}
                disabled={progress.saving}
                variant="secondary"
              />
            ) : progress.notice === 'Progress reset' ? (
              <Button
                label="Undo"
                accessibilityLabel="Undo starting over and restore previous stage progress"
                onPress={() => void progress.undoLastChange()}
                disabled={progress.saving}
                variant="secondary"
              />
            ) : null}
          </View>
        ) : null}
      </Card>

      <Modal
        animationType="slide"
        transparent
        visible={selectedStage !== null || confirmation === 'restart'}
        onRequestClose={closeDetails}>
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close stage details"
            onPress={closeDetails}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.stageSheet, { backgroundColor: colors.surface, borderColor: colors.border, paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: colors.navy }]}>
                {confirmation === 'restart' ? 'Start over?' : selectedStage}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close stage details"
                onPress={closeDetails}
                style={styles.closeButton}>
                <Ionicons name="close" size={24} color={colors.navy} />
              </Pressable>
            </View>
            {confirmation ? (
              <View accessibilityRole="alert" style={styles.confirmation}>
                <Body>
                  {confirmation === 'clear'
                    ? `Confirm that you have cleared ${selectedStage}. Your tracker will move to the next stage.`
                    : 'This will clear your selection stage progress. Do you want to start over?'}
                </Body>
                <Button
                  label={confirmation === 'clear' ? 'Yes, I cleared this stage' : 'Yes, start over'}
                  accessibilityLabel={confirmation === 'clear' ? 'Confirm that this stage is cleared' : 'Confirm starting over'}
                  onPress={() => void confirmAction()}
                  loading={progress.saving}
                />
                <Button
                  label="Cancel"
                  accessibilityLabel="Cancel stage progress change"
                  onPress={() => setConfirmation(null)}
                  disabled={progress.saving}
                  variant="secondary"
                />
                {progress.error ? (
                  <Text accessibilityRole="alert" style={[styles.progressError, { color: colors.danger }]}>{progress.error}</Text>
                ) : null}
              </View>
            ) : selectedStage ? (
              <ScrollView contentContainerStyle={styles.sheetContent} showsVerticalScrollIndicator={false}>
                <Body>{stageDetails[selectedStage].description}</Body>
                <Text style={[styles.tipsTitle, { color: colors.navy }]}>Preparation tips</Text>
                {stageDetails[selectedStage].tips.map((tip, index) => (
                  <Text key={tip} style={[styles.tip, { color: colors.text }]}>{index + 1}. {tip}</Text>
                ))}
                <Button
                  label="Related resources"
                  accessibilityLabel={`Open related resources for ${selectedStage}`}
                  onPress={openRelatedResources}
                  variant="secondary"
                />
                {selectedStage === progress.currentStage ? (
                  <Button
                    label="I cleared this stage"
                    accessibilityLabel={`Mark ${selectedStage} as cleared`}
                    onPress={() => setConfirmation('clear')}
                    disabled={progress.loading || progress.saving}
                  />
                ) : null}
                {progress.error ? (
                  <Text accessibilityRole="alert" style={[styles.progressError, { color: colors.danger }]}>{progress.error}</Text>
                ) : null}
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  pageContainer: { flex: 1 },
  page: { padding: theme.pagePadding, paddingBottom: 36, gap: 18 },
  stickyFooter: {
    backgroundColor: theme.colors.white,
    borderTopColor: theme.colors.border,
    borderTopWidth: 1,
    paddingHorizontal: theme.pagePadding,
    paddingTop: 12,
  },
  heading: { color: theme.colors.navy, fontFamily: theme.font.bold, fontSize: 28, lineHeight: 36 },
  subheading: { color: theme.colors.navy, fontFamily: theme.font.semibold, fontSize: 22, lineHeight: 30 },
  sectionTitle: { color: theme.colors.navy, fontFamily: theme.font.semibold, fontSize: 22, lineHeight: 30 },
  body: { color: theme.colors.text, fontFamily: theme.font.regular, fontSize: 18, lineHeight: 27 },
  card: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    borderWidth: 1,
    gap: 12,
    padding: 18,
  },
  button: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 50,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  secondaryButton: { backgroundColor: theme.colors.white },
  textButton: { borderWidth: 0 },
  buttonText: { fontFamily: theme.font.semibold, fontSize: 18, lineHeight: 27 },
  disabled: { opacity: 0.65 },
  pressed: { opacity: 0.8 },
  field: { gap: 7 },
  label: { color: theme.colors.navy, fontFamily: theme.font.semibold, fontSize: 16, lineHeight: 24 },
  input: {
    backgroundColor: theme.colors.white,
    borderColor: theme.colors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: theme.colors.text,
    fontFamily: theme.font.regular,
    fontSize: 18,
    minHeight: 52,
    paddingHorizontal: 14,
  },
  hint: { color: theme.colors.muted, fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
  error: { color: theme.colors.danger, fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
  stageRow: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 68,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  upcomingStage: { opacity: 0.76 },
  stageIcon: { alignItems: 'center', borderRadius: 18, height: 36, justifyContent: 'center', width: 36 },
  stageNumber: { fontFamily: theme.font.semibold, fontSize: 16 },
  stageCopy: { flex: 1, gap: 2 },
  stageName: { fontFamily: theme.font.semibold, fontSize: 16, lineHeight: 23 },
  stageStatus: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 22 },
  congratulations: { borderRadius: 12, gap: 12, padding: 14 },
  congratulationsText: { fontFamily: theme.font.semibold, fontSize: 16, lineHeight: 24 },
  progressError: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
  progressNotice: { borderRadius: 12, gap: 10, padding: 12 },
  progressNoticeText: { fontFamily: theme.font.semibold, fontSize: 16, lineHeight: 24 },
  modalBackdrop: { backgroundColor: 'rgba(0, 0, 0, 0.45)', flex: 1, justifyContent: 'flex-end' },
  stageSheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    maxHeight: '85%',
    paddingHorizontal: theme.pagePadding,
    paddingTop: 16,
  },
  sheetHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  sheetTitle: { flex: 1, fontFamily: theme.font.bold, fontSize: 22, lineHeight: 30 },
  closeButton: { alignItems: 'center', height: 48, justifyContent: 'center', width: 48 },
  sheetContent: { gap: 14, paddingBottom: 16 },
  tipsTitle: { fontFamily: theme.font.semibold, fontSize: 18, lineHeight: 26 },
  tip: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
  confirmation: { gap: 14, paddingBottom: 12 },
});
