import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';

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
  action?: { label: string; onPress: () => void; testID?: string };
  testID?: string;
};

/** Icon in a tinted circle, title, body and an optional action (DESIGN.md section 9). */
export function EmptyState({ title, message, icon = 'leaf', action, testID }: EmptyStateProps) {
  const styles = useStyles();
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
        <Button
          label={action.label}
          onPress={action.onPress}
          variant="ghost"
          align="center"
          testID={action.testID}
        />
      ) : null}
    </View>
  );
}

type ErrorStateProps = { message?: string; onRetry?: () => void; testID?: string };

export function ErrorState({ message, onRetry, testID }: ErrorStateProps) {
  const { t } = useTranslation();
  const styles = useStyles();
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
        <Button
          label={t('common.retry')}
          onPress={onRetry}
          variant="secondary"
          icon="refresh-cw"
          align="center"
        />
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
