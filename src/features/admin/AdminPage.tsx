import type { PropsWithChildren, ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Screen } from '@/components';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { makeStyles, useTheme } from '@/theme';

type AdminPageProps = PropsWithChildren<{
  title: string;
  subtitle?: string;
  /** Under the title (a button or a segmented control); wraps to full width on phones. */
  action?: ReactNode;
  /** Replaces the title block (detail pages: back link and breadcrumb). */
  topBar?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}>;

/**
 * Admin page: plain canvas (no gradient band), a dark title with the notification bell on the same
 * line, an optional action row, then the content in a centered column (max 1120). Cards sit on
 * the canvas.
 */
export function AdminPage({
  title,
  subtitle,
  action,
  topBar,
  refreshing,
  onRefresh,
  children,
}: AdminPageProps) {
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  useDocumentTitle(title);
  return (
    <Screen padded={false} safeTop={false} refreshing={refreshing} onRefresh={onRefresh}>
      <View style={styles.page}>
        <View style={[styles.column, { paddingTop: insets.top + theme.spacing.lg }]}>
          {topBar ?? (
            <View style={styles.header}>
              <View style={styles.titleRow}>
                <View style={styles.titleText}>
                  <AppText variant="metricLg" role="heading" aria-level={1}>
                    {title}
                  </AppText>
                  {subtitle ? (
                    <AppText variant="bodyMedium" color="textMuted">
                      {subtitle}
                    </AppText>
                  ) : null}
                </View>
                <NotificationBell />
              </View>
              {action ? <View style={styles.action}>{action}</View> : null}
            </View>
          )}
          {children}
        </View>
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  page: { width: '100%', backgroundColor: t.colors.bg },
  column: {
    width: '100%',
    maxWidth: t.layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: t.layout.gutter,
    paddingBottom: t.spacing.xxl,
    gap: t.spacing.xl,
  },
  header: { gap: t.spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  titleText: { flex: 1, minWidth: 0, gap: t.spacing.xs },
  action: { alignSelf: 'stretch', maxWidth: '100%' },
}));
