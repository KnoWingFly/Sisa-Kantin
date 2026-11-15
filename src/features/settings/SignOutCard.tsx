import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText, BottomSheet, Button, Icon } from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles } from '@/theme';

type SignOutCardProps = {
  /** Sign-out failure message for the page toast. */
  onError: (message: string) => void;
};

/**
 * The one danger zone of Akun: an explicit card, never a row that looks like navigation, plus a
 * confirmation sheet (slides up on phones, centred on wide screens). The session ends only after
 * the second, deliberate tap.
 */
export function SignOutCard({ onError }: SignOutCardProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const { signOut } = useSession();
  const { wide } = useBreakpoint();
  const [confirming, setConfirming] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      onError(t('settings.signOutError'));
      setConfirming(false);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <View style={styles.card} testID="sign-out-card">
      <View style={styles.head}>
        <View style={styles.icon}>
          <Icon name="log-out" size="lg" color="dangerText" />
        </View>
        <View style={styles.copy}>
          <AppText variant="titleMd" color="dangerText">
            {t('settings.signOutTitle')}
          </AppText>
          <AppText variant="labelMd" color="textMuted">
            {t('settings.signOutBody')}
          </AppText>
        </View>
      </View>
      <Button
        label={t('auth.signOut')}
        icon="log-out"
        variant="danger"
        size="compact"
        block={!wide}
        onPress={() => setConfirming(true)}
        testID="sign-out"
      />

      <BottomSheet
        visible={confirming}
        title={t('settings.signOutConfirmTitle')}
        onClose={() => {
          if (!signingOut) setConfirming(false);
        }}
        testID="sign-out-dialog"
        footer={
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button
                label={t('common.cancel')}
                variant="ghost"
                size="compact"
                block
                onPress={() => setConfirming(false)}
                disabled={signingOut}
              />
            </View>
            <View style={styles.action}>
              <Button
                label={t('settings.signOutConfirm')}
                variant="danger"
                size="compact"
                block
                loading={signingOut}
                onPress={() => void handleSignOut()}
                testID="sign-out-confirm"
              />
            </View>
          </View>
        }
      >
        <AppText variant="body" color="textMuted">
          {t('settings.signOutConfirmBody')}
        </AppText>
      </BottomSheet>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    gap: t.spacing.lg,
    padding: t.spacing.xl,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surface,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.dangerSoft,
    ...t.elevation,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  icon: {
    width: t.layout.iconTileLg,
    height: t.layout.iconTileLg,
    borderRadius: t.radius.button,
    backgroundColor: t.colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  actions: { flexDirection: 'row', gap: t.spacing.sm },
  action: { flex: 1, minWidth: 0 },
}));
