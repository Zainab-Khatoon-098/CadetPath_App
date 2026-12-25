import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import courses from '@/data/courses.json';
import { useAuth } from '@/components/auth-provider';
import { Body, Button, Card, Field, Heading, Page, SectionTitle, useThemeColors } from '@/components/ui';
import { theme } from '@/constants/theme';

type Application = {
  applicationId: string;
  applicationDate: string;
  courseId: string;
  courseTitle: string;
  fullName: string;
  feeStatus?: 'Paid' | 'Pending';
};

type PaymentMethod = 'Card' | 'JazzCash' | 'Easypaisa' | 'Bank Transfer';

const methods: PaymentMethod[] = ['Card', 'JazzCash', 'Easypaisa', 'Bank Transfer'];
const REGISTRATION_FEE = 5000;

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function formatCard(value: string) {
  return value.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

function formatMobile(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  return digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits;
}

export default function PaymentScreen() {
  const { user, ready } = useAuth();
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ applicationId?: string }>();
  const requestedId = firstParam(params.applicationId);
  const [application, setApplication] = useState<Application | null>(null);
  const [loadingApplication, setLoadingApplication] = useState(true);
  const [method, setMethod] = useState<PaymentMethod>('Card');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [mobile, setMobile] = useState('');
  const [accountTitle, setAccountTitle] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [paying, setPaying] = useState(false);
  const [success, setSuccess] = useState('');
  const [loadError, setLoadError] = useState('');

  const applicationKey = user ? `cadetpath.applications.${encodeURIComponent(user.email)}` : '';
  const paymentKey = user ? `cadetpath.payments.${encodeURIComponent(user.email)}` : '';

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      router.replace('/login' as never);
      return;
    }
    let active = true;
    AsyncStorage.getItem(applicationKey)
      .then((saved) => {
        if (!active) return;
        if (!saved) {
          setApplication(null);
          return;
        }
        const parsed: unknown = JSON.parse(saved);
        if (!Array.isArray(parsed)) throw new Error('Saved applications are not valid.');
        const applications = parsed as Application[];
        setApplication(
          applications.find((item) => item.applicationId === requestedId) ??
            applications[applications.length - 1] ??
            null,
        );
      })
      .catch((error: unknown) => {
        console.error('Unable to load the saved application.', error);
        if (active) setLoadError('Saved application details could not be loaded. Please return to your application and try again.');
      })
      .finally(() => {
        if (active) setLoadingApplication(false);
      });
    return () => {
      active = false;
    };
  }, [ready, user, applicationKey, requestedId]);

  const tuitionFee = useMemo(() => {
    const course = courses.find(
      (item) => item.id === application?.courseId || item.title === application?.courseTitle,
    );
    return course?.fee ?? 0;
  }, [application]);

  const total = REGISTRATION_FEE + tuitionFee;

  function validatePayment() {
    const next: Record<string, string> = {};
    if (method === 'Card') {
      if (cardNumber.replace(/\s/g, '').length !== 16)
        next.cardNumber = 'Card number must contain 16 digits in 4-4-4-4 format.';
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
        next.expiry = 'Enter expiry in MM/YY format.';
      } else {
        const [month, year] = expiry.split('/').map(Number);
        const expires = new Date(2000 + year, month, 0);
        if (expires < new Date()) next.expiry = 'Enter a future expiry date.';
      }
      if (!/^\d{3,4}$/.test(cvv)) next.cvv = 'CVV must contain 3 or 4 digits.';
    } else if (method === 'JazzCash' || method === 'Easypaisa') {
      if (!/^03\d{2}-\d{7}$/.test(mobile))
        next.mobile = 'Enter a mobile number in 03XX-XXXXXXX format.';
    } else {
      if (!accountTitle.trim()) next.accountTitle = 'Account title is required.';
      if (!/^\d{10,20}$/.test(accountNumber))
        next.accountNumber = 'Enter an account number with 10 to 20 digits.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function confirmPayment() {
    if (!validatePayment()) return;
    Alert.alert(
      'Confirm payment',
      `Pay PKR ${total.toLocaleString()} using ${method}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Confirm and pay', onPress: () => void processPayment() },
      ],
      { cancelable: true },
    );
  }

  async function processPayment() {
    if (!user || !application) return;
    setPaying(true);
    setSuccess('');
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 900));
      const now = new Date();
      const savedPayments = await AsyncStorage.getItem(paymentKey);
      let payments: { receiptNumber: string }[] = [];
      if (savedPayments) {
        const parsed: unknown = JSON.parse(savedPayments);
        if (!Array.isArray(parsed)) throw new Error('Saved payment records are not valid.');
        payments = parsed as { receiptNumber: string }[];
      }
      const sequence = payments.reduce((maximum, payment) => {
        const match = /^RC-\d{4}-(\d{4})$/.exec(payment.receiptNumber);
        return match ? Math.max(maximum, Number(match[1])) : maximum;
      }, payments.length);
      const year = now.getFullYear();
      const receiptNumber = `RC-${year}-${String(sequence + 1).padStart(4, '0')}`;
      const receipt = {
        receiptNumber,
        dateTime: now.toISOString(),
        studentName: application.fullName || user.name,
        course: application.courseTitle,
        amount: total,
        method,
        status: 'Paid',
        applicationId: application.applicationId,
      };

      await AsyncStorage.setItem(paymentKey, JSON.stringify([...payments, receipt]));

      const savedApplications = await AsyncStorage.getItem(applicationKey);
      if (savedApplications) {
        const parsed: unknown = JSON.parse(savedApplications);
        if (Array.isArray(parsed)) {
          const applications = (parsed as Application[]).map((item) =>
            item.applicationId === application.applicationId
              ? { ...item, feeStatus: 'Paid' as const }
              : item,
          );
          await AsyncStorage.setItem(applicationKey, JSON.stringify(applications));
        }
      }

      setSuccess(`Payment successful. Receipt ${receiptNumber}`);
      router.replace({
        pathname: '/receipt',
        params: { receiptNumber },
      });
    } catch (error) {
      console.error('Unable to complete payment.', error);
      setErrors({ submit: 'Unable to complete the payment. Please try again.' });
    } finally {
      setPaying(false);
    }
  }

  if (!ready || loadingApplication) {
    return (
      <Page>
        <Button
          label="Back"
          accessibilityLabel="Go back from Payment"
          onPress={() => router.back()}
          variant="secondary"
        />
        <Heading>Payment</Heading>
        <Body>Loading payment details...</Body>
      </Page>
    );
  }
  if (!user) return null;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.keyboard}>
      <Page>
        <Button
          label="Back"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          variant="secondary"
        />
        <Heading>Payment</Heading>
        {loadError ? (
          <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{loadError}</Text>
        ) : null}

        {!application ? (
          <Card>
            <SectionTitle>No application found</SectionTitle>
            <Body>Submit an admission application before continuing to payment.</Body>
            <Button
              label="Browse courses"
              accessibilityLabel="Browse courses"
              onPress={() => router.push('/courses')}
            />
          </Card>
        ) : (
          <>
            <View accessibilityRole="alert" style={[styles.submitted, { backgroundColor: colors.successSurface, borderColor: colors.success }]}>
              <Text style={[styles.submittedTitle, { color: colors.success }]}>Application submitted</Text>
                <Text style={[styles.submittedText, { color: colors.success }]}>Application ID: {application.applicationId}</Text>
            </View>

            <Card>
              <SectionTitle>Order summary</SectionTitle>
              <Body>Student: {application.fullName || user.name}</Body>
              <Body>Application ID: {application.applicationId}</Body>
              <Body>Course: {application.courseTitle}</Body>
              <View style={styles.line} />
              <Body>Registration fee: PKR {REGISTRATION_FEE.toLocaleString()}</Body>
              <Body>Tuition fee: PKR {tuitionFee.toLocaleString()}</Body>
              <Text style={[styles.total, { color: colors.navy }]}>Total: PKR {total.toLocaleString()}</Text>
            </Card>

            <Card>
              <Text style={[styles.secureText, { color: colors.greenDark }]}>Secure payment</Text>
              <Body>Payment details are used only to complete this transaction.</Body>
            </Card>

            <SectionTitle>Payment method</SectionTitle>
            <View accessibilityRole="tablist" style={styles.tabs}>
              {methods.map((item) => {
                const selected = item === method;
                return (
                  <Pressable
                    key={item}
                    accessibilityRole="tab"
                    accessibilityLabel={`Pay with ${item}`}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setMethod(item);
                      setErrors({});
                    }}
                    style={({ pressed }) => [
                      styles.tab,
                      { backgroundColor: selected ? colors.green : colors.surface, borderColor: selected ? colors.green : colors.border },
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[styles.tabText, { color: selected ? colors.white : colors.navy }]}>{item}</Text>
                  </Pressable>
                );
              })}
            </View>

            {method === 'Card' ? (
              <Card>
                <Field
                  label="Card number"
                  accessibilityLabel="Card number"
                  hint="Enter 16 digits in 4-4-4-4 format."
                  value={cardNumber}
                  onChangeText={(value) => setCardNumber(formatCard(value))}
                  keyboardType="number-pad"
                  error={errors.cardNumber}
                  returnKeyType="next"
                />
                <Field
                  label="Expiry"
                  accessibilityLabel="Card expiry"
                  hint="Example: 12/29"
                  value={expiry}
                  onChangeText={(value) => setExpiry(formatExpiry(value))}
                  keyboardType="number-pad"
                  error={errors.expiry}
                  returnKeyType="next"
                />
                <Field
                  label="CVV"
                  accessibilityLabel="CVV"
                  hint="Enter the 3 or 4 digit security code."
                  value={cvv}
                  onChangeText={(value) => setCvv(value.replace(/\D/g, '').slice(0, 4))}
                  keyboardType="number-pad"
                  secureTextEntry
                  error={errors.cvv}
                  returnKeyType="done"
                />
              </Card>
            ) : null}

            {method === 'JazzCash' || method === 'Easypaisa' ? (
              <Card>
                <Field
                  label="Mobile number"
                  accessibilityLabel={`${method} mobile number`}
                  hint="Example: 0300-1234567"
                  value={mobile}
                  onChangeText={(value) => setMobile(formatMobile(value))}
                  keyboardType="phone-pad"
                  error={errors.mobile}
                  returnKeyType="done"
                />
              </Card>
            ) : null}

            {method === 'Bank Transfer' ? (
              <Card>
                <Field
                  label="Account title"
                  accessibilityLabel="Bank account title"
                  hint="Enter the name on the bank account."
                  value={accountTitle}
                  onChangeText={setAccountTitle}
                  error={errors.accountTitle}
                  returnKeyType="next"
                />
                <Field
                  label="Account number"
                  accessibilityLabel="Bank account number"
                  hint="Enter 10 to 20 digits."
                  value={accountNumber}
                  onChangeText={(value) => setAccountNumber(value.replace(/\D/g, '').slice(0, 20))}
                  keyboardType="number-pad"
                  error={errors.accountNumber}
                  returnKeyType="done"
                />
              </Card>
            ) : null}

            {errors.submit ? (
              <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{errors.submit}</Text>
            ) : null}
            {success ? (
              <Text accessibilityRole="alert" style={[styles.success, { color: colors.success }]}>{success}</Text>
            ) : null}
            <Button
              label="Pay now"
              accessibilityLabel={`Pay PKR ${total.toLocaleString()} now`}
              onPress={confirmPayment}
              loading={paying}
            />
          </>
        )}
      </Page>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  submitted: {
    borderColor: theme.colors.success,
    borderRadius: theme.radius,
    borderWidth: 1,
    padding: 18,
  },
  submittedTitle: { fontFamily: theme.font.bold, fontSize: 18, lineHeight: 27 },
  submittedText: { fontFamily: theme.font.semibold, fontSize: 16, lineHeight: 24, marginTop: 4 },
  line: { borderTopColor: theme.colors.border, borderTopWidth: 1, marginVertical: 4 },
  total: { fontFamily: theme.font.bold, fontSize: 18, lineHeight: 27, marginTop: 4 },
  secureText: { fontFamily: theme.font.semibold, fontSize: 18, lineHeight: 27 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tab: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 12,
  },
  tabText: { fontFamily: theme.font.semibold, fontSize: 16 },
  error: { fontFamily: theme.font.regular, fontSize: 16, lineHeight: 24 },
  success: { fontFamily: theme.font.semibold, fontSize: 16, lineHeight: 24 },
  pressed: { opacity: 0.78 },
});
