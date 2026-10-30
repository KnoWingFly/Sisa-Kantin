import { LinearGradient } from 'expo-linear-gradient';
import type { PropsWithChildren, ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Screen } from '@/components';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { makeStyles, useTheme } from '@/theme';

type AdminPageProps = PropsWithChildren<{
  title: string;
  subtitle?: string;
  /** Right of the title (a button or a segmented control on the gradient). */
  action?: ReactNode;
  /** Replaces the title block (detail pages: back link and breadcrumb). */
  topBar?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}>;

/**
 * Admin page: a gradient that fades into the canvas behind the white title, then the content in a
 * centered column (max 1120). The page is flat; cards sit on the canvas.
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
  const band = theme.layout.adminBandHeight + insets.top;
  return (
    <Screen padded={false} safeTop={false} refreshing={refreshing} onRefresh={onRefresh}>
      <View style={styles.page}>
        <LinearGradient
          colors={[theme.colors.heroFrom, theme.colors.heroTo, theme.colors.bg]}
          locations={[0, 0.55, 1]}
          style={[styles.band, { height: band }]}
          pointerEvents="none"
        />
        <View style={[styles.column, { paddingTop: insets.top + theme.spacing.lg }]}>
          {topBar ?? (
            <View style={styles.titleRow}>
              <View style={styles.titleText}>
                <AppText variant="metricLg" color="onHero" role="heading" aria-level={1}>
                  {title}
                </AppText>
                {subtitle ? (
                  <AppText variant="bodyMedium" color="onHeroMuted">
                    {subtitle}
                  </AppText>
                ) : null}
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
  band: { position: 'absolute', top: 0, left: 0, right: 0 },
  column: {
    width: '100%',
    maxWidth: t.layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: t.layout.gutter,
    paddingBottom: t.spacing.xxl,
    gap: t.spacing.xl,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.lg, flexWrap: 'wrap' },
  titleText: { flex: 1, minWidth: t.layout.headerTitleMin, gap: t.spacing.xs },
  action: { flexShrink: 0 },
}));
