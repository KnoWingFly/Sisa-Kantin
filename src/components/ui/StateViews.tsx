import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';

/**
 * Runs a reload or retry action and reports it as busy until it settles, for at least
 * motion.minBusyMs so a fast refetch still shows its spinner. Actions may return a promise
 * (e.g. `() => query.refetch()`); a plain function counts as done after the minimum.
 */
function useBusyAction(action: (() => unknown) | undefined) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  // A successful retry often unmounts this view first: no timer or state update after that.
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);
  const run = () => {
    if (!action || busy) return;
    setBusy(true);
    const minimum = new Promise((resolve) => {
      timer.current = setTimeout(resolve, theme.motion.minBusyMs);
    });
    void Promise.allSettled([Promise.resolve().then(action), minimum]).then(() => {
      if (mounted.current) setBusy(false);
    });
  };
  return { busy, run };
}

/** Spinner and "Memuat ulang…" under a reload button while it runs (announced politely). */
function BusyNote({ busy }: { busy: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={styles.busyRow} accessibilityLiveRegion="polite" role="status">
      {busy ? (
        <>
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <AppText variant="labelMd" color="textMuted">
            {t('common.reloading')}
          </AppText>
        </>
      ) : null}
    </View>
  );
}

/** After this long, the spinner explains that the connection may be slow. */
export const SLOW_AFTER_MS = 8_000;

export function Loading({ label }: { label?: string }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  const text = label ?? t('common.loading');
  return (
    <View style={styles.center}>
      <View style={styles.progress} accessibilityRole="progressbar" accessibilityLabel={text}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <AppText color="textMuted" align="center">
          {text}
        </AppText>
      </View>
      {/* Outside the progressbar so screen readers announce it. */}
      {slow ? (
        <AppText
          color="textMuted"
          align="center"
          role="status"
          accessibilityLiveRegion="polite"
          testID="loading-slow"
        >
          {t('common.slow')}
        </AppText>
      ) : null}
    </View>
  );
}

type EmptyStateProps = {
  title: string;
  message?: string;
  icon?: IconName;
  /** onPress may return a promise; the button shows a spinner until it settles. */
  action?: { label: string; onPress: () => unknown; testID?: string };
  testID?: string;
};

/** Icon in a tinted circle, title, body and an optional action (DESIGN.md section 9). */
export function EmptyState({ title, message, icon = 'leaf', action, testID }: EmptyStateProps) {
  const styles = useStyles();
  const { busy, run } = useBusyAction(action?.onPress);
  return (
    <View style={styles.center} testID={testID}>
      <View style={styles.circle}>
        <Icon name={icon} size="xl" color="primary" />
      </View>
      <AppText variant="titleMd" align="center" role="heading">
        {title}
      </AppText>
      {message ? (
        <AppText color="textMuted" align="center" style={styles.message}>
          {message}
        </AppText>
      ) : null}
      {action ? (
        <>
          <Button
            label={action.label}
            onPress={run}
            variant="ghost"
            align="center"
            loading={busy}
            testID={action.testID}
          />
          <BusyNote busy={busy} />
        </>
      ) : null}
    </View>
  );
}

type ErrorStateProps = {
  message?: string;
  /** May return a promise; the button shows a spinner until it settles. */
  onRetry?: () => unknown;
  testID?: string;
};

export function ErrorState({ message, onRetry, testID }: ErrorStateProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const { busy, run } = useBusyAction(onRetry);
  return (
    <View style={styles.center} testID={testID}>
      <View style={[styles.circle, styles.errorCircle]}>
        <Icon name="circle-alert" size="xl" color="dangerText" />
      </View>
      <AppText
        variant="titleMd"
        color="dangerText"
        align="center"
        style={styles.message}
        role="alert"
        accessibilityLiveRegion="polite"
      >
        {message ?? t('common.genericError')}
      </AppText>
      {onRetry ? (
        <>
          <Button
            label={t('common.retry')}
            onPress={run}
            variant="secondary"
            icon="refresh-cw"
            align="center"
            loading={busy}
          />
          <BusyNote busy={busy} />
        </>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.xxl,
    paddingHorizontal: t.spacing.lg,
  },
  progress: { alignItems: 'center', gap: t.spacing.md },
  // Fixed height so the layout does not jump when the note appears.
  busyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.sm,
    minHeight: t.layout.minTouchTarget,
  },
  circle: {
    width: t.layout.thumbSize + t.spacing.lg,
    height: t.layout.thumbSize + t.spacing.lg,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  errorCircle: { backgroundColor: t.colors.dangerSoft },
  message: { maxWidth: t.layout.maxFormWidth },
}));
