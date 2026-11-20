import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import {
  AppText,
  Button,
  Card,
  CheckSuccess,
  CodeInput,
  CODE_LENGTH,
  CountdownPill,
  FadeRise,
  Icon,
  StatusChip,
  useMotionEnabled,
} from '@/components';
import { formatRupiah, formatTime } from '@/lib/format';
import { rpcErrorCode, rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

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
 *
 * The entry card is the screen's focal card; the result appears beneath it (fade plus a small
 * rise) instead of replacing it, so the typed code stays readable while the cashier checks the
 * order. Green is kept for the delivered state only.
 */
export function ConfirmPickupForm({ preview, confirm }: ConfirmPickupFormProps) {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);
  const [delivering, setDelivering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<PickupPreview | null>(null);
  const [done, setDone] = useState<PickupResult | null>(null);
  const [scanning, setScanning] = useState(false);
  // The card's own width, not the viewport: inside the split it is narrower than the page, and
  // only a card that can hold the code boxes and the actions on one line goes side by side.
  const [cardWidth, setCardWidth] = useState(0);
  const rowCard = cardWidth >= theme.layout.confirmRowCardMin;
  // Refs, not state: two taps (or Enter + tap) in one frame must send one request.
  const inFlight = useRef(false);
  // Native phones only: on web and desktop staff type the code.
  const canScan = Platform.OS !== 'web';
  const complete = code.length === CODE_LENGTH;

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

  function clearInput() {
    setCode('');
    setOrder(null);
    setError(null);
  }

  function reset() {
    setCode('');
    setOrder(null);
    setDone(null);
    setError(null);
  }

  if (done) {
    return (
      <FadeRise key="done">
        <Card style={styles.card} testID="confirm-success">
          <View style={styles.success}>
            <CheckSuccess size="lg" />
            <View style={styles.successText}>
              <AppText variant="titleLg" align="center" role="alert">
                {t('confirm.done')}
              </AppText>
              <AppText align="center" color="textMuted">
                {t('confirm.orderTitle', { title: done.listing_title, quantity: done.quantity })}
              </AppText>
            </View>
            <View style={styles.successAmount}>
              <AppText variant="labelSm" color="textMuted" align="center">
                {t('confirm.totalLabel')}
              </AppText>
              <AppText variant="metricLg" align="center" testID="confirm-due">
                {formatRupiah(done.total_due)}
              </AppText>
            </View>
            <Button
              label={t('confirm.next')}
              icon="hash"
              onPress={reset}
              block
              testID="confirm-next"
            />
          </View>
        </Card>
      </FadeRise>
    );
  }

  return (
    <View style={styles.wrap}>
      <FadeRise>
        <Card style={styles.card} testID="confirm-entry">
          <View
            style={[styles.entry, rowCard ? styles.entryRow : null]}
            onLayout={(event) => setCardWidth(event.nativeEvent.layout.width)}
          >
            <View style={[styles.inputBlock, rowCard ? styles.inputBlockRow : null]}>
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
                // On a wide card "Hapus" moves into the action column, above "Cek kode".
                labelAction={
                  rowCard ? undefined : (
                    <Button
                      label={t('confirm.clear')}
                      icon="delete"
                      variant="ghost"
                      size="compact"
                      onPress={clearInput}
                      disabled={code.length === 0 || checking || delivering}
                      testID="confirm-clear"
                    />
                  )
                }
                testID="confirm-input"
              />
              <CheckingRail active={checking} />
            </View>
            <View style={[styles.actions, rowCard ? styles.actionsRow : null]}>
              {rowCard ? (
                <Button
                  label={t('confirm.clear')}
                  icon="delete"
                  variant="ghost"
                  size="compact"
                  onPress={clearInput}
                  disabled={code.length === 0 || checking || delivering}
                  block
                  testID="confirm-clear"
                />
              ) : null}
              <Button
                label={t('confirm.check')}
                icon="search"
                onPress={() => void check()}
                loading={checking}
                disabled={!complete || delivering}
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
            </View>
          </View>
        </Card>
      </FadeRise>
      {canScan ? (
        <QrScannerModal
          visible={scanning}
          onClose={() => setScanning(false)}
          onScanned={onScanned}
        />
      ) : null}
      {order ? (
        <FadeRise key={order.order_id}>
          <Card style={styles.card} testID="confirm-order">
            <View style={[styles.result, rowCard ? styles.resultRow : null]}>
              <View style={[styles.resultCol, rowCard ? styles.resultColRow : null]}>
                <View style={styles.resultHead}>
                  <View style={styles.resultIcon}>
                    <Icon name="clipboard-check" size="xl" color="primaryText" />
                  </View>
                  <View style={styles.resultText}>
                    <StatusChip label={t('confirm.ready')} tone="primary" icon="circle-check" />
                    <AppText variant="titleMd">
                      {t('confirm.orderTitle', {
                        title: order.listing_title,
                        quantity: order.quantity,
                      })}
                    </AppText>
                  </View>
                </View>
                <View style={styles.deadline}>
                  <CountdownPill deadline={order.pickup_deadline} />
                  <AppText variant="labelSm" color="textMuted" style={styles.tabular}>
                    {t('confirm.deadline', {
                      time: formatTime(order.pickup_deadline, i18n.language),
                    })}
                  </AppText>
                </View>
                <View style={styles.note}>
                  <Icon name="info" size="sm" color="primaryText" />
                  <AppText variant="labelSm" color="textMuted" style={styles.flex}>
                    {t('confirm.note')}
                  </AppText>
                </View>
              </View>
              <View style={[styles.resultCol, rowCard ? styles.resultColRow : null]}>
                <View style={styles.money}>
                  <AppText variant="labelSm" color="textMuted">
                    {t('confirm.totalLabel')}
                  </AppText>
                  <AppText variant="metricLg" testID="confirm-total">
                    {formatRupiah(order.total_due)}
                  </AppText>
                </View>
                <View style={styles.grid}>
                  <View style={[styles.detail, styles.half]}>
                    <AppText variant="captionXs" color="textMuted">
                      {t('confirm.buyerLabel')}
                    </AppText>
                    <AppText variant="labelMd" numberOfLines={2}>
                      {order.student_name}
                    </AppText>
                  </View>
                  <View style={[styles.detail, styles.half]}>
                    <AppText variant="captionXs" color="textMuted">
                      {t('confirm.paymentLabel')}
                    </AppText>
                    <AppText variant="labelMd">{t('confirm.paymentValue')}</AppText>
                  </View>
                </View>
                <Button
                  label={t('confirm.deliver')}
                  icon="check-check"
                  onPress={() => void deliver()}
                  loading={delivering}
                  block
                  testID="confirm-deliver"
                />
              </View>
            </View>
          </Card>
        </FadeRise>
      ) : null}
    </View>
  );
}

/** Thin indeterminate rail under the boxes while preview_pickup runs; no layout jump when idle. */
function CheckingRail({ active }: { active: boolean }) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const [width, setWidth] = useState(0);
  const progress = useSharedValue(0);
  const sweepMs = theme.motion.codeCheckingSweepMs;

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  useEffect(() => {
    if (!active || !motionEnabled) return;
    progress.set(0);
    progress.set(withRepeat(withTiming(1, { duration: sweepMs, easing: Easing.linear }), -1));
    return () => cancelAnimation(progress);
  }, [active, motionEnabled, progress, sweepMs]);

  const bandWidth = width * theme.motion.codeCheckingBand;
  const band = useAnimatedStyle(() => ({
    transform: [{ translateX: -bandWidth + progress.get() * (width + bandWidth) }],
  }));

  return (
    <View
      style={styles.railSlot}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      onLayout={onLayout}
    >
      <View style={[styles.railTrack, active ? null : styles.railHidden]}>
        <Animated.View style={[styles.railBand, { width: bandWidth }, band]} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.lg },
  card: { gap: t.spacing.md },
  flex: { flex: 1, minWidth: 0 },
  // One line on a card wide enough for the boxes and a fixed action column; stacked otherwise.
  entry: { gap: t.spacing.md },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: t.spacing.xl,
  },
  inputBlock: { gap: t.spacing.xs },
  inputBlockRow: { width: t.layout.confirmCodeWidth, flexShrink: 1 },
  actions: { gap: t.spacing.sm },
  actionsRow: { width: t.layout.confirmActionWidth, flexShrink: 0 },
  // The found order: the facts on the left, what the cashier collects and hands over on the right.
  result: { gap: t.spacing.md },
  resultRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xl },
  resultCol: { gap: t.spacing.md },
  resultColRow: { flex: 1, minWidth: 0 },
  railSlot: { height: t.spacing.sm, justifyContent: 'center' },
  railTrack: {
    height: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    overflow: 'hidden',
  },
  railHidden: { opacity: 0 },
  railBand: {
    height: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primary,
  },
  resultHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  resultIcon: {
    width: t.layout.quickActionIcon + t.spacing.xs,
    height: t.layout.quickActionIcon + t.spacing.xs,
    borderRadius: t.radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  resultText: { flex: 1, minWidth: 0, gap: t.spacing.xs, alignItems: 'flex-start' },
  deadline: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: t.spacing.sm,
  },
  money: {
    gap: t.spacing.xs / 2,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceAlt,
  },
  grid: { flexDirection: 'row', gap: t.spacing.sm, flexWrap: 'wrap' },
  detail: {
    gap: t.spacing.xs / 2,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceAlt,
  },
  half: { flex: 1, minWidth: t.layout.accountDetailWidth / 2 },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.primarySoft,
  },
  success: {
    alignItems: 'center',
    gap: t.spacing.lg,
    width: '100%',
    maxWidth: t.layout.confirmSuccessWidth,
    alignSelf: 'center',
  },
  successText: { gap: t.spacing.xs, alignItems: 'center' },
  successAmount: { gap: t.spacing.xs / 2, alignItems: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
}));
