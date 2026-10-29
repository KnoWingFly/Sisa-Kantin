import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing, typography } from '@/theme';

function subscribe(onChange: () => void): () => void {
  return onlineManager.subscribe(onChange);
}

/**
 * Shown while the device is offline (browser online/offline events on web, via
 * TanStack Query's onlineManager). Queries pause while offline and resume on
 * reconnect; actions fail fast with the "connection problem" message.
 */
export function OfflineBanner() {
  const { t } = useTranslation();
  const online = useSyncExternalStore(subscribe, () => onlineManager.isOnline());
  const insets = useSafeAreaInsets();
  if (online) return null;
  return (
    <View
      style={[styles.banner, { paddingTop: insets.top + spacing.sm }]}
      role="status"
      accessibilityLiveRegion="polite"
      testID="offline-banner"
    >
      <Text style={styles.text}>{t('common.offline')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.danger,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  text: { ...typography.label, color: colors.onPrimary, textAlign: 'center' },
});
