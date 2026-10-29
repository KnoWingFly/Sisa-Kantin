import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '@/theme';

type ScreenProps = PropsWithChildren<{
  /** Wraps content in a ScrollView (default true). */
  scroll?: boolean;
  /**
   * 'wide' for grids and dashboards (1120); 'form' caps the column at 640 but keeps the same left
   * edge as wide screens, so titles never jump between tabs; 'auth' is a centred card column.
   */
  width?: 'wide' | 'form' | 'auth';
  /** Sticky bar under the scroll area (reserve bar, save bar). */
  footer?: ReactNode;
  /** Pull to refresh (native). */
  refreshing?: boolean;
  onRefresh?: () => void;
  testID?: string;
}>;

/** Page container: safe area, keyboard avoidance, centred column with a capped width. */
export function Screen({
  children,
  scroll = true,
  width = 'wide',
  footer,
  refreshing,
  onRefresh,
  testID,
}: ScreenProps) {
  const styles = useStyles();
  const theme = useTheme();
  const inner = width === 'wide' ? null : width === 'form' ? styles.form : styles.auth;
  const content = (
    <View style={[styles.content, width === 'auth' ? styles.authOuter : null]}>
      {inner ? <View style={inner}>{children}</View> : children}
    </View>
  );
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']} testID={testID}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              onRefresh && Platform.OS !== 'web' ? (
                <RefreshControl
                  refreshing={refreshing ?? false}
                  onRefresh={onRefresh}
                  tintColor={theme.colors.primary}
                  colors={[theme.colors.primary]}
                />
              ) : undefined
            }
          >
            {content}
          </ScrollView>
        ) : (
          <View style={[styles.flex, styles.scrollContent]}>{content}</View>
        )}
        {footer ? (
          <View style={styles.footer}>
            <View style={[styles.footerInner, width === 'form' ? styles.form : null]}>
              {footer}
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((t) => ({
  safe: { flex: 1, backgroundColor: t.colors.bg },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, alignItems: 'center' },
  content: {
    width: '100%',
    maxWidth: t.layout.maxContentWidth,
    flexGrow: 1,
    paddingHorizontal: t.layout.gutter,
    paddingVertical: t.spacing.xl,
    gap: t.spacing.xl,
  },
  form: { width: '100%', maxWidth: t.layout.maxFormWidth, gap: t.spacing.xl },
  authOuter: { justifyContent: 'center', alignItems: 'center' },
  auth: { width: '100%', maxWidth: t.layout.maxAuthWidth, gap: t.spacing.lg },
  footer: {
    alignItems: 'center',
    backgroundColor: t.colors.surface,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
    ...('boxShadow' in t.elevation ? { boxShadow: t.elevation.boxShadow } : null),
  },
  footerInner: {
    width: '100%',
    maxWidth: t.layout.maxContentWidth,
    paddingHorizontal: t.layout.gutter,
    paddingVertical: t.spacing.md,
  },
}));
