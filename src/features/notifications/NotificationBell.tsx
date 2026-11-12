import { useQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, IconButton, PopOnChange } from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { makeStyles, motion } from '@/theme';

import { fetchUnreadCount, notificationKeys } from './api';
import { inboxHref } from './routes';

/** Bell with an unread badge; opens the role's notification inbox. In-app only (no push). */
export function NotificationBell({ tone = 'neutral' }: { tone?: 'neutral' | 'hero' }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const role = useSession().profile?.role ?? null;
  const unread = useQuery({
    queryKey: notificationKeys.unread,
    queryFn: fetchUnreadCount,
    enabled: role !== null,
  });
  const { refetch } = unread;
  // Realtime is the primary signal; refetch whenever a screen with the bell regains focus too.
  useFocusEffect(
    useCallback(() => {
      if (role !== null) void refetch();
    }, [role, refetch]),
  );
  if (!role) return null;
  const count = unread.data ?? 0;
  const label = count > 0 ? t('notifications.bellUnread', { count }) : t('notifications.bell');
  return (
    <View>
      <IconButton
        icon="bell"
        tone={tone}
        accessibilityLabel={label}
        onPress={() => router.push(inboxHref(role))}
        testID="notification-bell"
      />
      {/* Always mounted, so the badge pops only when it appears (0 to unread), not on every screen. */}
      <PopOnChange
        trigger={count > 0}
        active={count > 0}
        from={motion.badgeScaleFrom}
        style={styles.badgeAnchor}
        pointerEvents="none"
      >
        {count > 0 ? (
          <View
            style={[styles.badge, tone === 'hero' ? styles.badgeHero : styles.badgeNeutral]}
            aria-hidden
            testID="notification-badge"
          >
            <AppText variant="captionXs" color="onDanger" style={styles.badgeText}>
              {count > 9 ? '9+' : String(count)}
            </AppText>
          </View>
        ) : null}
      </PopOnChange>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  // The badge clears the 22px bell glyph: it starts at the glyph's right edge and sits above it.
  badgeAnchor: { position: 'absolute', top: -2, right: -7 },
  badge: {
    minWidth: t.layout.badgeSize,
    height: t.layout.badgeSize,
    borderWidth: 2,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.dangerSolid,
  },
  badgeHero: { borderColor: t.colors.heroFrom },
  badgeNeutral: { borderColor: t.colors.bg },
  badgeText: { fontVariant: ['tabular-nums'] },
}));
