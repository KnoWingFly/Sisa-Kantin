import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/theme';

import { Button } from './Button';

export function Loading({ label }: { label?: string }) {
  const { t } = useTranslation();
  const text = label ?? t('common.loading');
  return (
    <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel={text}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.message}>{text}</Text>
    </View>
  );
}

type EmptyStateProps = { title: string; message?: string; testID?: string };

export function EmptyState({ title, message, testID }: EmptyStateProps) {
  return (
    <View style={styles.center} testID={testID}>
      <Text style={styles.title} role="heading">
        {title}
      </Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

type ErrorStateProps = { message?: string; onRetry?: () => void; testID?: string };

export function ErrorState({ message, onRetry, testID }: ErrorStateProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.center} testID={testID} role="alert">
      <Text style={[styles.title, styles.errorTitle]}>{message ?? t('common.genericError')}</Text>
      {onRetry ? <Button label={t('common.retry')} onPress={onRetry} variant="secondary" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxl,
  },
  title: { ...typography.heading, color: colors.text, textAlign: 'center' },
  errorTitle: { color: colors.danger },
  message: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
});
