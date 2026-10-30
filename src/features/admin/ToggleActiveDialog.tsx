import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, Dialog, Icon, type IconName } from '@/components';
import type { ColorTokens } from '@/theme';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { adminKeys, setCanteenActive, type CanteenDetail } from './api';

type ToggleActiveDialogProps = {
  visible: boolean;
  canteen: CanteenDetail;
  onClose: () => void;
  onDone: (active: boolean) => void;
};

/** Deactivate (with the real consequences listed) or reactivate a canteen. */
export function ToggleActiveDialog(props: ToggleActiveDialogProps) {
  return props.visible ? <ToggleActiveBody {...props} /> : null;
}

function ToggleActiveBody({ visible, canteen, onClose, onDone }: ToggleActiveDialogProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const toggle = useMutation({ mutationFn: setCanteenActive });
  const deactivating = canteen.is_active;

  async function confirm() {
    if (toggle.isPending) return;
    setError(null);
    try {
      await toggle.mutateAsync({ canteenId: canteen.id, active: !deactivating });
      await queryClient.invalidateQueries({ queryKey: adminKeys.all });
      onDone(!deactivating);
      onClose();
    } catch (e) {
      // Safe to retry: the RPC is idempotent, so pressing again finishes a half-done change.
      setError(rpcErrorText(t, e));
    }
  }

  const consequences: {
    icon: IconName;
    text: string;
    sub: string;
    tone: 'danger' | 'primary' | 'success';
  }[] = [
    {
      icon: 'circle-x',
      text: t('admin.toggle.c1', { count: canteen.active_listings }),
      sub: t('admin.toggle.c1Sub'),
      tone: 'danger',
    },
    {
      icon: 'shopping-bag',
      text: t('admin.toggle.c2', { count: canteen.pending_orders }),
      sub: t('admin.toggle.c2Sub'),
      tone: 'danger',
    },
    { icon: 'eye-off', text: t('admin.toggle.c3'), sub: t('admin.toggle.c3Sub'), tone: 'primary' },
    { icon: 'lock', text: t('admin.toggle.c4'), sub: t('admin.toggle.c4Sub'), tone: 'primary' },
    {
      icon: 'shield-check',
      text: t('admin.toggle.c5'),
      sub: t('admin.toggle.c5Sub'),
      tone: 'success',
    },
    {
      icon: 'rotate-ccw',
      text: t('admin.toggle.c6'),
      sub: t('admin.toggle.c6Sub'),
      tone: 'primary',
    },
  ];
  const tones: Record<
    'danger' | 'primary' | 'success',
    { fg: keyof ColorTokens; style: 'tileDanger' | 'tilePrimary' | 'tileSuccess' }
  > = {
    danger: { fg: 'danger', style: 'tileDanger' },
    primary: { fg: 'primaryText', style: 'tilePrimary' },
    success: { fg: 'success', style: 'tileSuccess' },
  };

  return (
    <Dialog
      visible={visible}
      title={
        deactivating
          ? t('admin.toggle.deactivateTitle', { name: canteen.name })
          : t('admin.toggle.reactivateTitle', { name: canteen.name })
      }
      subtitle={
        deactivating ? t('admin.toggle.subtitleDeactivate') : t('admin.toggle.subtitleReactivate')
      }
      icon={deactivating ? 'triangle-alert' : 'rotate-ccw'}
      iconTone={deactivating ? 'danger' : 'primary'}
      size="wide"
      onClose={onClose}
      dismissable={!toggle.isPending}
      footer={
        <View style={styles.footer}>
          <Button
            label={t('common.cancel')}
            variant="secondary"
            onPress={onClose}
            disabled={toggle.isPending}
          />
          <Button
            label={
              deactivating
                ? t('admin.toggle.confirmDeactivate')
                : t('admin.toggle.confirmReactivate')
            }
            icon={deactivating ? 'ban' : 'rotate-ccw'}
            variant={deactivating ? 'danger' : 'primary'}
            onPress={() => void confirm()}
            loading={toggle.isPending}
          />
        </View>
      }
    >
      <View style={styles.body}>
        {deactivating ? (
          <>
            <AppText color="textMuted">{t('admin.toggle.intro')}</AppText>
            {consequences.map((c) => (
              <View key={c.text} style={styles.item}>
                <View style={[styles.tile, styles[tones[c.tone].style]]}>
                  <Icon name={c.icon} size="md" color={tones[c.tone].fg} />
                </View>
                <View style={styles.flex}>
                  <AppText variant="labelMd">{c.text}</AppText>
                  <AppText variant="labelSm" color="textMuted">
                    {c.sub}
                  </AppText>
                </View>
              </View>
            ))}
          </>
        ) : (
          <AppText>{t('admin.toggle.reactivateNote')}</AppText>
        )}
        {error ? (
          <AppText color="dangerText" role="alert" style={styles.error}>
            {error}
          </AppText>
        ) : null}
      </View>
    </Dialog>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  body: { gap: t.spacing.sm },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: t.spacing.md },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radius.thumb,
    backgroundColor: t.colors.surfaceAlt,
  },
  tile: {
    width: t.layout.iconTile - t.spacing.xs,
    height: t.layout.iconTile - t.spacing.xs,
    borderRadius: t.radius.thumb,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileDanger: { backgroundColor: t.colors.dangerSoft },
  tilePrimary: { backgroundColor: t.colors.primarySoft },
  tileSuccess: { backgroundColor: t.colors.successSoft },
  error: {
    backgroundColor: t.colors.dangerSoft,
    borderRadius: t.radius.input,
    padding: t.spacing.md,
  },
}));
