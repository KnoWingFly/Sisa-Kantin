import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, Dialog, Icon, PressableScale } from '@/components';
import { rpcErrorCode, rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { AdminField } from './AdminField';
import { adminKeys, resetCanteenPassword } from './api';
import { generatePassword, MIN_PASSWORD } from './password';

type ResetPasswordDialogProps = {
  visible: boolean;
  canteenId: string;
  canteenName: string;
  loginId: string;
  onClose: () => void;
  /** Hands the new password to the "result" dialog; the parent clears it when that closes. */
  onReset: (result: { loginId: string; password: string }) => void;
};

/** Reset the shared canteen password (admin picks one or generates it). */
export function ResetPasswordDialog(props: ResetPasswordDialogProps) {
  // Mounted only while open, so the typed password and any error vanish with the dialog.
  return props.visible ? <ResetPasswordBody {...props} /> : null;
}

function ResetPasswordBody({
  visible,
  canteenId,
  canteenName,
  loginId,
  onClose,
  onReset,
}: ResetPasswordDialogProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const queryClient = useQueryClient();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const reset = useMutation({ mutationFn: resetCanteenPassword });

  async function submit() {
    if (reset.isPending) return;
    if (password.length < MIN_PASSWORD) {
      setError(t('admin.form.passwordMin'));
      return;
    }
    setError(null);
    try {
      const result = await reset.mutateAsync({ canteenId, password });
      await queryClient.invalidateQueries({ queryKey: adminKeys.history(canteenId) });
      onReset({ loginId, password: result.password ?? password });
      setPassword('');
      onClose();
    } catch (e) {
      setError(
        rpcErrorCode(e) === 'WEAK_PASSWORD' ? t('admin.form.passwordMin') : rpcErrorText(t, e),
      );
    }
  }

  return (
    <Dialog
      visible={visible}
      title={t('admin.reset.title')}
      subtitle={loginId}
      icon="lock-keyhole"
      closeButton
      onClose={onClose}
      dismissable={!reset.isPending}
      footer={
        <View style={styles.footer}>
          <View style={styles.footerCancel}>
            <Button
              label={t('common.cancel')}
              variant="secondary"
              onPress={onClose}
              disabled={reset.isPending}
              block
            />
          </View>
          <View style={styles.footerSubmit}>
            <Button
              label={t('admin.reset.submit')}
              icon="key-round"
              onPress={() => void submit()}
              loading={reset.isPending}
              block
            />
          </View>
        </View>
      }
    >
      <View style={styles.body}>
        <View style={styles.account}>
          <Icon name="store" size="md" color="textMuted" />
          <AppText variant="captionXs" color="textMuted" style={[styles.flex, styles.upper]}>
            {t('admin.reset.target')}
          </AppText>
          <View style={styles.name}>
            <AppText variant="labelMd" color="primaryText" numberOfLines={1}>
              {canteenName}
            </AppText>
          </View>
        </View>
        <View style={styles.notice}>
          <Icon name="info" color="primaryText" />
          <AppText variant="body" style={styles.flex}>
            {t('admin.reset.notice')}
          </AppText>
        </View>
        <AdminField
          label={t('admin.reset.newPassword')}
          placeholder={t('admin.form.passwordPlaceholder')}
          labelRight={
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={t('admin.form.generate')}
              onPress={() => setPassword(generatePassword())}
              style={styles.generate}
            >
              <Icon name="refresh-cw" size="xs" color="primaryText" />
              <AppText variant="labelSm" color="primaryText">
                {t('admin.form.generate')}
              </AppText>
            </PressableScale>
          }
          icon="key-round"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          helper={t('admin.reset.hint')}
          error={error ?? undefined}
        />
      </View>
    </Dialog>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  upper: { textTransform: 'uppercase' },
  body: { gap: t.spacing.lg },
  footer: { flexDirection: 'row', gap: t.spacing.md, width: '100%' },
  footerCancel: { flex: 1 },
  footerSubmit: { flex: 2 },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.button,
    backgroundColor: t.colors.surfaceAlt,
  },
  name: {
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surface,
    flexShrink: 1,
  },
  notice: {
    flexDirection: 'row',
    gap: t.spacing.md,
    alignItems: 'flex-start',
    backgroundColor: t.colors.primarySoft,
    borderRadius: t.radius.card,
    padding: t.spacing.lg,
  },
  generate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    minHeight: t.layout.chipHeight - t.spacing.sm,
  },
}));
