import HeaderName from '@/components/header/HeaderName';
import { Button, Card, Input } from '@/components/ui';
import { MaintenanceRepo, getDb } from '@/db';
import { useAuth } from '@/context/auth';
import { colors, spacing, typography } from '@/theme/tokens';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const REQUIRED_CONFIRMATION = 'ZAP';

const DbZapScreen = () => {
  const router = useRouter();
  const { user, isAdmin, verifyCurrentPassword } = useAuth();
  const [accessPassword, setAccessPassword] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [isVerifyingAccess, setIsVerifyingAccess] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [isZapping, setIsZapping] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [retainedAdmin, setRetainedAdmin] = useState<{
    username: string;
    password: string;
    userId: number;
    storeId: number;
  } | null>(null);

  const canZap = confirmation.trim().toUpperCase() === REQUIRED_CONFIRMATION && !isZapping;

  const handleUnlock = () => {
    if (isVerifyingAccess) return;
    setIsVerifyingAccess(true);
    setUnlockError(null);

    (async () => {
      const ok = await verifyCurrentPassword(accessPassword);
      if (!ok) {
        setUnlockError('Invalid password.');
        return;
      }
      setIsUnlocked(true);
      setAccessPassword('');
    })()
      .catch((error) => {
        console.error(error);
        setUnlockError('Failed to verify password.');
      })
      .finally(() => setIsVerifyingAccess(false));
  };

  const handleZap = () => {
    if (!canZap) return;

    Alert.alert(
      'Confirm DB Zap',
      'This will permanently delete transaction and master records. One admin account will be kept.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Proceed',
          style: 'destructive',
          onPress: () => {
            setIsZapping(true);
            setStatusText(null);
            (async () => {
              const db = await getDb();
              const result = await MaintenanceRepo.zapRecordsKeepOneAdmin(db);
              setRetainedAdmin({
                username: result.username,
                password: result.password,
                userId: result.admin_user_id,
                storeId: result.store_id,
              });
              setStatusText('Database zap complete.');
              setConfirmation('');
            })()
              .catch((error) => {
                console.error(error);
                setStatusText('Database zap failed. Check logs and try again.');
              })
              .finally(() => setIsZapping(false));
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <HeaderName title="DB Zap" onBack={() => router.back()} />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {!user || !isAdmin ? (
          <Card variant="danger">
            <Text allowFontScaling style={styles.statusTitle}>
              Access Denied
            </Text>
            <Text allowFontScaling style={styles.dangerText}>
              Only owner/admin users can access Database Zap.
            </Text>
          </Card>
        ) : !isUnlocked ? (
          <Card variant="warning" elevated>
            <Text allowFontScaling style={styles.statusTitle}>
              Admin Verification
            </Text>
            <Text allowFontScaling style={styles.warningText}>
              Enter your account password to access this module.
            </Text>

            <Input
              label="Account Password"
              value={accessPassword}
              onChangeText={setAccessPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              errorText={unlockError ?? undefined}
              containerStyle={styles.fieldSpacing}
              accessibilityHint="Required to unlock database zap module"
            />

            <Button
              label={isVerifyingAccess ? 'Verifying...' : 'Unlock'}
              variant="secondary"
              loading={isVerifyingAccess}
              onPress={handleUnlock}
              disabled={isVerifyingAccess}
              style={styles.unlockButton}
              textStyle={styles.unlockButtonText}
              accessibilityHint="Verifies your current admin password"
            />
          </Card>
        ) : (
          <View style={styles.stack}>
            <Card variant="danger">
              <Text allowFontScaling style={styles.statusTitle}>
                Danger Zone
              </Text>
              <Text allowFontScaling style={styles.dangerText}>
                Deletes records from: Sales, Sale Items, Inventory Moves, Incoming, Outgoing, Items,
                Categories, Customers, Tender/X/Z readings, and Sequences.
              </Text>
            </Card>

            <Card elevated>
              <Input
                label="Type ZAP to continue"
                value={confirmation}
                onChangeText={setConfirmation}
                autoCapitalize="characters"
                autoCorrect={false}
                placeholder="ZAP"
                accessibilityHint="Type ZAP in uppercase to enable destructive action"
              />

              <Button
                label={isZapping ? 'Zapping...' : 'Zap Database Records'}
                onPress={handleZap}
                loading={isZapping}
                disabled={!canZap}
                variant="danger"
                style={styles.fieldSpacing}
                accessibilityHint="Permanently clears database records while retaining one admin"
              />

              {statusText ? (
                <Card variant="info" style={styles.messageCard}>
                  <Text allowFontScaling style={styles.infoText}>
                    {statusText}
                  </Text>
                </Card>
              ) : null}

              {retainedAdmin ? (
                <Card variant="success" style={styles.messageCard}>
                  <Text allowFontScaling style={styles.statusTitle}>
                    Retained Admin Account
                  </Text>
                  <Text
                    allowFontScaling
                    style={styles.successText}
                  >{`User ID: ${retainedAdmin.userId}`}</Text>
                  <Text
                    allowFontScaling
                    style={styles.successText}
                  >{`Store ID: ${retainedAdmin.storeId}`}</Text>
                  <Text
                    allowFontScaling
                    style={styles.successText}
                  >{`Username: ${retainedAdmin.username}`}</Text>
                  <Text
                    allowFontScaling
                    style={styles.successText}
                  >{`Password: ${retainedAdmin.password}`}</Text>
                </Card>
              ) : null}
            </Card>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default DbZapScreen;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  stack: {
    gap: spacing.sm,
  },
  fieldSpacing: {
    marginTop: spacing.sm,
  },
  unlockButton: {
    marginTop: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.status.warning,
  },
  unlockButtonText: {
    color: colors.text.primary,
  },
  messageCard: {
    marginTop: spacing.sm,
  },
  statusTitle: {
    color: colors.text.secondary,
    fontFamily: typography.family.semibold,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  warningText: {
    marginTop: spacing.xs,
    color: colors.status.warning,
    fontFamily: typography.family.regular,
    fontSize: typography.size.body,
    lineHeight: typography.lineHeight.body,
  },
  dangerText: {
    marginTop: spacing.xs,
    color: colors.status.danger,
    fontFamily: typography.family.regular,
    fontSize: typography.size.body,
    lineHeight: typography.lineHeight.body,
  },
  infoText: {
    color: colors.status.info,
    fontFamily: typography.family.medium,
    fontSize: typography.size.body,
    lineHeight: typography.lineHeight.body,
  },
  successText: {
    marginTop: spacing.xs,
    color: colors.status.success,
    fontFamily: typography.family.regular,
    fontSize: typography.size.body,
    lineHeight: typography.lineHeight.body,
  },
});
