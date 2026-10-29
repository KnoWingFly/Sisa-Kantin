import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '@/theme';

import { AppText } from './ui/AppText';
import { Icon } from './ui/Icon';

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
  const styles = useStyles();
  const theme = useTheme();
  const online = useSyncExternalStore(subscribe, () => onlineManager.isOnline());
  const insets = useSafeAreaInsets();
  if (online) return null;
  return (
    <View
      style={[styles.banner, { paddingTop: insets.top + theme.spacing.sm }]}
      role="status"
      accessibilityLiveRegion="polite"
    >
      <Icon name="wifi-off" size="md" color="danger" />
      <AppText variant="label" color="danger" testID="offline-banner">
        {t('common.offline')}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.sm,
    backgroundColor: t.colors.dangerSoft,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
  },
}));
