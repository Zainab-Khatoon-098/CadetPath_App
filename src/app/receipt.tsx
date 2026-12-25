import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/components/auth-provider';
import { Body, Button, Card, Heading, Page, SectionTitle, useThemeColors } from '@/components/ui';
import { theme } from '@/constants/theme';

type Receipt = {
  receiptNumber: string;
  dateTime: string;
  studentName: string;
  course: string;
  amount: number;
  method: string;
  status: 'Paid';
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function ReceiptScreen() {
  const { user, ready } = useAuth();
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ receiptNumber?: string }>();
  const requestedReceipt = firstParam(params.receiptNumber);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [shareError, setShareError] = useState('');

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      router.replace('/login' as never);
      return;
    }
    let active = true;
    const key = `cadetpath.payments.${encodeURIComponent(user.email)}`;
    AsyncStorage.getItem(key)
      .then((saved) => {
        if (!active) return;
        if (!saved) {
          setReceipt(null);
          return;
        }
        const parsed: unknown = JSON.parse(saved);
        if (!Array.isArray(parsed)) throw new Error('Saved receipts are not valid.');
        const receipts = parsed as Receipt[];
        setReceipt(
          receipts.find((item) => item.receiptNumber === requestedReceipt) ??
            receipts[receipts.length - 1] ??
            null,
        );
      })
      .catch((error: unknown) => {
        console.error('Unable to load the receipt.', error);
        if (active) setError('Saved receipt details could not be loaded. Please return Home or try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ready, user, requestedReceipt]);

  async function shareReceipt() {
    if (!receipt) return;
    const date = new Date(receipt.dateTime).toLocaleString();
    setShareError('');
    try {
      await Share.share({
        title: `CadetPath receipt ${receipt.receiptNumber}`,
        message:
          `CadetPath Payment Receipt\n` +
          `Receipt: ${receipt.receiptNumber}\n` +
          `Date: ${date}\n` +
          `Student: ${receipt.studentName}\n` +
          `Course: ${receipt.course}\n` +
          `Amount: PKR ${receipt.amount.toLocaleString()}\n` +
          `Payment method: ${receipt.method}\n` +
          `Status: ${receipt.status}`,
      });
    } catch (caught) {
      console.error('Unable to share the receipt.', caught);
      setShareError('Unable to share the receipt right now.');
    }
  }

  if (!ready || loading) {
    return (
      <Page>
        <Button
          label="Back"
          accessibilityLabel="Go back to Home"
          onPress={() => router.replace('/(tabs)' as never)}
          variant="secondary"
        />
        <Heading>Receipt</Heading>
        <Body>Loading receipt...</Body>
      </Page>
    );
  }
  if (!user) return null;

  return (
    <Page>
      <Button
        label="Back"
        accessibilityLabel="Go back to home"
        onPress={() => router.replace('/(tabs)' as never)}
        variant="secondary"
      />
      <Heading>Receipt</Heading>
      {error ? <Text accessibilityRole="alert" style={[styles.status, { color: colors.danger }]}>{error}</Text> : null}
      {!receipt ? (
        <Card>
          <SectionTitle>Receipt unavailable</SectionTitle>
          <Body>No payment receipt has been saved for this account.</Body>
        </Card>
      ) : (
        <>
          <View accessibilityRole="alert" style={[styles.success, { backgroundColor: colors.successSurface, borderColor: colors.success }]}>
            <Text style={[styles.successTitle, { color: colors.success }]}>Payment complete</Text>
            <Text style={[styles.successText, { color: colors.success }]}>Status: {receipt.status}</Text>
          </View>
          <Card>
            <SectionTitle>Receipt details</SectionTitle>
            <Body>Receipt number: {receipt.receiptNumber}</Body>
            <Body>Date: {new Date(receipt.dateTime).toLocaleString()}</Body>
            <Body>Student name: {receipt.studentName}</Body>
            <Body>Course: {receipt.course}</Body>
            <Body>Amount: PKR {receipt.amount.toLocaleString()}</Body>
            <Body>Payment method: {receipt.method}</Body>
            <Text style={[styles.status, { color: colors.success }]}>Status: {receipt.status}</Text>
          </Card>
          <Button
            label="Share receipt"
            accessibilityLabel="Share payment receipt"
            onPress={() => void shareReceipt()}
            variant="secondary"
          />
          {shareError ? <Text accessibilityRole="alert" style={[styles.status, { color: colors.danger }]}>{shareError}</Text> : null}
        </>
      )}
      <Button
        label="Go to Home"
        accessibilityLabel="Go to home screen"
        onPress={() => router.replace('/(tabs)' as never)}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  success: {
    borderColor: theme.colors.success,
    borderRadius: theme.radius,
    borderWidth: 1,
    padding: 18,
  },
  successTitle: { fontFamily: theme.font.bold, fontSize: 18, lineHeight: 27 },
  successText: { fontFamily: theme.font.semibold, fontSize: 16, lineHeight: 24, marginTop: 4 },
  status: { fontFamily: theme.font.bold, fontSize: 16, lineHeight: 24 },
});
