import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, Dialog, Icon, PressableScale } from '@/components';
import { makeStyles } from '@/theme';

type CopyRowProps = { label: string; value: string; mono?: boolean };

function CopyRow({ label, value, mono = false }: CopyRowProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await Clipboard.setStringAsync(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <View style={styles.row}>
      <View style={styles.value}>
        <AppText variant="captionXs" color="textMuted" style={styles.upper}>
          {label}
        </AppText>
        <AppText variant="titleLg" selectable style={mono ? styles.mono : null}>
          {value}
        </AppText>
      </View>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={t('admin.ready.copyA11y', { label })}
        onPress={() => void copy()}
        style={styles.copy}
      >
        <Icon name={copied ? 'check' : 'copy'} size="sm" color="primaryText" />
        <AppText variant="labelMd" color="primaryText">
          {copied ? t('admin.ready.copied') : t('admin.ready.copy')}
        </AppText>
      </PressableScale>
    </View>
  );
}

type CredentialsDialogProps = {
  /** null closes the dialog. The password exists only in this prop while the dialog is open. */
  credentials: { loginId: string; password: string; kind: 'created' | 'reset' } | null;
  onDone: () => void;
};

/**
 * "Akun siap" (after creating a canteen) and the result of a password reset: shows the ID login and
 * the password ONCE. The parent clears `credentials` on close, so nothing outlives the dialog.
 */
export function CredentialsDialog({ credentials, onDone }: CredentialsDialogProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const created = credentials?.kind === 'created';
  return (
    <Dialog
      visible={credentials !== null}
      title={created ? t('admin.ready.title') : t('admin.reset.doneTitle')}
      onClose={onDone}
      dismissable={false}
      hideHeader
      size={created ? 'wide' : 'md'}
    >
      {credentials && created ? (
        <View style={styles.body}>
          <View style={styles.checkRing}>
            <View style={styles.check}>
              <Icon name="check" size="xl" color="onPrimary" />
            </View>
          </View>
          <View style={styles.center}>
            <AppText variant="metricLg" align="center" role="heading" aria-level={2}>
              {t('admin.ready.title')}
            </AppText>
            <AppText color="textMuted" align="center">
              {t('admin.ready.subtitle')}
            </AppText>
          </View>
          <View style={styles.card}>
            <CopyRow label={t('admin.ready.loginId')} value={credentials.loginId} />
            <CopyRow label={t('admin.ready.password')} value={credentials.password} />
          </View>
          <View style={styles.warning} accessibilityRole="alert">
            <Icon name="triangle-alert" color="urgency" />
            <AppText variant="labelMd" color="text" style={styles.flex}>
              {t('admin.ready.warning')}
            </AppText>
          </View>
          <Button label={t('admin.ready.done')} onPress={onDone} block />
        </View>
      ) : null}
      {credentials && !created ? (
        <View style={styles.body}>
          <View style={styles.resetHead}>
            <View style={styles.resetCheck}>
              <Icon name="circle-check" size="lg" color="success" />
            </View>
            <AppText variant="titleMd" style={styles.flex} role="heading" aria-level={2}>
              {t('admin.reset.doneTitle')}
            </AppText>
            <View style={styles.important}>
              <AppText variant="captionXs" color="dangerText">
                {t('admin.ready.important')}
              </AppText>
            </View>
          </View>
          <View style={styles.card}>
            <CopyRow label={t('admin.reset.newPassword')} value={credentials.password} mono />
          </View>
          <AppText variant="labelSm" color="textMuted">
            {t('admin.ready.resetNote')}
          </AppText>
          <Button label={t('admin.ready.close')} onPress={onDone} block />
        </View>
      ) : null}
    </Dialog>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  upper: { textTransform: 'uppercase' },
  body: { gap: t.spacing.lg },
  center: { alignItems: 'center', gap: t.spacing.xs },
  checkRing: {
    alignSelf: 'center',
    width: t.layout.adminThumb - t.spacing.sm,
    height: t.layout.adminThumb - t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    width: t.layout.iconTileLg + t.spacing.sm,
    height: t.layout.iconTileLg + t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    gap: t.spacing.sm,
    padding: t.spacing.sm,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surfaceAlt,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radius.button,
    backgroundColor: t.colors.surface,
  },
  value: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  mono: { fontFamily: 'monospace', color: t.colors.primaryText },
  copy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    minHeight: t.layout.chipHeight,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primarySoft,
  },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    backgroundColor: t.colors.urgencySoft,
    borderRadius: t.radius.input,
    padding: t.spacing.md,
  },
  resetHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  resetCheck: {
    width: t.layout.iconTile,
    height: t.layout.iconTile,
    borderRadius: t.radius.button,
    backgroundColor: t.colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  important: {
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.dangerSoft,
  },
}));
