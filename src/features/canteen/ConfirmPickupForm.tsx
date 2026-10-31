import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { AppText, Button, Card, CodeInput, Icon, StatusChip, useMotionEnabled } from '@/components';
import { formatRupiah } from '@/lib/format';
import { rpcErrorCode, rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import type { PickupPreview, PickupResult } from './api';
import { isValidPickupCode } from './pickupCode';
import { QrScannerModal } from './QrScannerModal';

type ConfirmPickupFormProps = {
  /** Read-only look at the order (preview_pickup). */
  preview: (code: string) => Promise<PickupPreview>;
  /** Completes the pickup (confirm_pickup). */
  confirm: (code: string) => Promise<PickupResult>;
};

const SHOWN_ERRORS = [
  'INVALID_CODE',
  'ALREADY_PICKED_UP',
  'DEADLINE_PASSED',
  'INVALID_STATUS',
] as const;

/**
 * Two steps: the canteen types the student's code, "Cek kode" shows the order, "Tandai sudah
 * diserahkan" completes it. Spaces, dashes and case do not matter.
 */
export function ConfirmPickupForm({ preview, confirm }: ConfirmPickupFormProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const motionEnabled = useMotionEnabled();
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);
  const [delivering, setDelivering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<PickupPreview | null>(null);
  const [done, setDone] = useState<PickupResult | null>(null);
  const [scanning, setScanning] = useState(false);
  // Refs, not state: two taps (or Enter + tap) in one frame must send one request.
  const inFlight = useRef(false);
  // Native phones only: on web and desktop staff type the code.
  const canScan = Platform.OS !== 'web';

  function fail(e: unknown) {
    const known = rpcErrorCode(e);
    setError(
      known && (SHOWN_ERRORS as readonly string[]).includes(known)
        ? t(`confirm.errors.${known as (typeof SHOWN_ERRORS)[number]}`)
        : rpcErrorText(t, e),
    );
  }

  async function check(value: string = code) {
    if (checking || inFlight.current) return;
    setError(null);
    if (!isValidPickupCode(value)) {
      setError(t('confirm.errors.format'));
      return;
    }
    inFlight.current = true;
    setChecking(true);
    try {
      setOrder(await preview(value));
    } catch (e) {
      fail(e);
    } finally {
      inFlight.current = false;
      setChecking(false);
    }
  }

  async function deliver() {
    if (delivering || inFlight.current) return;
    setError(null);
    inFlight.current = true;
    setDelivering(true);
    try {
      setDone(await confirm(code));
    } catch (e) {
      fail(e);
      setOrder(null);
    } finally {
      inFlight.current = false;
      setDelivering(false);
    }
  }

  /** A scan only fills the code and previews it; staff still confirm the handover. */
  function onScanned(data: string) {
    setScanning(false);
    const scanned = data.replace(/\s+/g, '').toUpperCase();
    setOrder(null);
    setDone(null);
    if (!isValidPickupCode(scanned)) {
      setError(t('confirm.errors.format'));
      return;
    }
    setCode(scanned);
    void check(scanned);
  }

  function reset() {
    setCode('');
    setOrder(null);
    setDone(null);
    setError(null);
  }

  if (done) {
    return (
      <Card style={styles.result} testID="confirm-success">
        <Animated.View entering={motionEnabled ? ZoomIn : undefined} style={styles.check}>
          <Icon name="check" color="onPrimary" size="xl" />
        </Animated.View>
        <AppText variant="titleLg" color="success" align="center" role="alert">
          {t('confirm.done')}
        </AppText>
        <AppText align="center">
          {t('confirm.orderTitle', { title: done.listing_title, quantity: done.quantity })}
        </AppText>
        <AppText variant="metricLg" align="center" testID="confirm-due">
          {formatRupiah(done.total_due)}
        </AppText>
        <Button
          label={t('confirm.next')}
          variant="secondary"
          onPress={reset}
          block
          testID="confirm-next"
        />
      </Card>
    );
  }

  return (
    <View style={styles.wrap}>
      <Card style={styles.form}>
        <CodeInput
          label={t('confirm.codeLabel')}
          value={code}
          onChange={(next) => {
            setCode(next);
            setError(null);
            setOrder(null);
          }}
          onSubmit={() => void check()}
          error={error ?? undefined}
          disabled={checking || delivering}
          autoFocus
          testID="confirm-input"
        />
        <View style={styles.clearRow}>
          <Button
            label={t('confirm.clear')}
            icon="delete"
            variant="ghost"
            size="compact"
            onPress={() => {
              setCode('');
              setError(null);
              setOrder(null);
            }}
            disabled={code.length === 0 || checking || delivering}
            testID="confirm-clear"
          />
        </View>
        <Button
          label={t('confirm.check')}
          icon="circle-check"
          onPress={() => void check()}
          loading={checking}
          disabled={code.length === 0}
          block
          testID="confirm-check"
        />
        {canScan ? (
          <Button
            label={t('confirm.scan')}
            icon="scan-qr-code"
            variant="secondary"
            onPress={() => {
              setError(null);
              setScanning(true);
            }}
            disabled={checking || delivering}
            block
            testID="confirm-scan"
          />
        ) : null}
      </Card>
      {canScan ? (
        <QrScannerModal
          visible={scanning}
          onClose={() => setScanning(false)}
          onScanned={onScanned}
        />
      ) : null}
      {order ? (
        <Card style={styles.form} testID="confirm-order">
          <View style={styles.resultHead}>
            <View style={styles.resultIcon}>
              <Icon name="circle-check" size="xl" color="success" />
            </View>
            <View style={styles.resultText}>
              <StatusChip label={t('confirm.ready')} tone="success" />
              <AppText variant="titleMd">
                {t('confirm.orderTitle', { title: order.listing_title, quantity: order.quantity })}
              </AppText>
            </View>
          </View>
          <View style={styles.box}>
            <AppText variant="labelSm" color="textMuted">
              {t('confirm.totalLabel')}
            </AppText>
            <AppText variant="metricLg" testID="confirm-total">
              {formatRupiah(order.total_due)}
            </AppText>
          </View>
          <View style={styles.grid}>
            <View style={[styles.box, styles.half]}>
              <AppText variant="captionXs" color="textMuted">
                {t('confirm.buyerLabel')}
              </AppText>
              <AppText variant="labelMd">{order.student_name}</AppText>
            </View>
            <View style={[styles.box, styles.half]}>
              <AppText variant="captionXs" color="textMuted">
                {t('confirm.paymentLabel')}
              </AppText>
              <AppText variant="labelMd">{t('confirm.paymentValue')}</AppText>
            </View>
          </View>
          <View style={styles.note}>
            <Icon name="info" size="md" color="primaryText" />
            <AppText variant="labelSm" color="textMuted" style={styles.resultText}>
              {t('confirm.note')}
            </AppText>
          </View>
          <Button
            label={t('confirm.deliver')}
            icon="check-check"
            onPress={() => void deliver()}
            loading={delivering}
            block
            testID="confirm-deliver"
          />
        </Card>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.lg },
  form: { gap: t.spacing.md },
  clearRow: { alignItems: 'flex-start' },
  resultHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  resultIcon: {
    width: t.layout.fabSize - t.spacing.sm,
    height: t.layout.fabSize - t.spacing.sm,
    borderRadius: t.radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.successSoft,
  },
  resultText: { flex: 1, minWidth: 0, gap: t.spacing.xs, alignItems: 'flex-start' },
  box: {
    gap: t.spacing.xs / 2,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceAlt,
  },
  grid: { flexDirection: 'row', gap: t.spacing.sm },
  half: { flex: 1, minWidth: 0 },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.primarySoft,
  },
  result: { alignItems: 'center', gap: t.spacing.md },
  check: {
    width: t.layout.fabSize,
    height: t.layout.fabSize,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
