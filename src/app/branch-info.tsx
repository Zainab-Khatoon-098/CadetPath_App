import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import entries from '@/data/entries.json';
import { Body, Button, Card, Heading, Page, SectionTitle, useThemeColors } from '@/components/ui';
import { theme } from '@/constants/theme';

type Force = keyof typeof entries;
const forces: Force[] = ['Army', 'Navy', 'Air Force'];

export default function BranchInfoScreen() {
  const colors = useThemeColors();
  const [selectedForce, setSelectedForce] = useState<Force>('Army');

  return (
    <Page>
      <Button label="Back" accessibilityLabel="Go back from Branch Information" onPress={() => router.back()} variant="secondary" />
      <Heading>Branch Information</Heading>
      <Body>Review entry pathways and check the current criteria before applying.</Body>

      <View accessibilityRole="tablist" style={styles.tabs}>
        {forces.map((force) => {
          const selected = force === selectedForce;
          return (
            <Pressable
              key={force}
              accessibilityRole="tab"
              accessibilityLabel={`${force} entries`}
              accessibilityState={{ selected }}
              onPress={() => setSelectedForce(force)}
              style={({ pressed }) => [
                styles.tab,
                { backgroundColor: selected ? colors.green : 'transparent' },
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.tabText, { color: selected ? colors.white : colors.navy }]}>{force}</Text>
            </Pressable>
          );
        })}
      </View>

      {entries[selectedForce].map((entry) => (
        <Card key={entry.id}>
          <SectionTitle>{entry.title}</SectionTitle>
          <Body>{entry.shortDescription}</Body>
          <Body>Eligibility: {entry.eligibility}</Body>
          <Body>Age range: {entry.ageRange}</Body>
          <Body>Education requirement: {entry.educationRequirement}</Body>
          <Button
            label="View courses"
            accessibilityLabel={`View courses for ${entry.title}`}
            onPress={() =>
              router.push({
                pathname: '/courses',
                params: { force: selectedForce, entryType: entry.title },
              })
            }
            variant="secondary"
          />
        </Card>
      ))}
      <Body style={{ color: colors.muted, fontSize: 16 }}>
        Check the official websites of the Pakistan Army, Navy and PAF for current requirements.
      </Body>
    </Page>
  );
}

const styles = StyleSheet.create({
  tabs: {
    borderColor: theme.colors.border,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    padding: 4,
  },
  tab: {
    alignItems: 'center',
    borderRadius: 10,
    flex: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 4,
  },
  tabText: { fontFamily: theme.font.semibold, fontSize: 16 },
  pressed: { opacity: 0.78 },
});
