import type { PropsWithChildren, ReactNode, RefObject } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, useTheme, webBlur } from '@/theme';

type ScreenProps = PropsWithChildren<{
  /** Wraps content in a ScrollView (default true). */
  scroll?: boolean;
  /**
   * 'wide' for grids and dashboards (1440); 'form' caps the column at 640 but keeps the same left
   * edge as wide screens, so titles never jump between tabs; 'narrow' caps at 640 and centers (Akun);
   * 'auth' is a centred card column.
   */
  width?: 'wide' | 'form' | 'narrow' | 'auth';
  /**
   * Full-bleed screens (padded=false) are centered with a capped width from 768px: 1120 on tablets,
   * 1440 on desktop. false lets the screen span the whole width (sign-in split layout).
   */
  contain?: boolean;
  /** Cap in px for bleed screens from 768px (overrides the 1120 / 1440 default), e.g. a focused form. */
  cap?: number;
  /** false: no padding or max width, so a gradient ScreenHeader and full-bleed rows reach the edges. */
  padded?: boolean;
  /** false when a gradient ScreenHeader (safeTop) already covers the top inset. */
  safeTop?: boolean;
  /** Sticky dock under the scroll area (translucent, blurred on web): reserve bar, save bar. */
  footer?: ReactNode;
  /** Pull to refresh (native). */
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Infinite lists: called when the scroll gets near the end of the content. */
  onEndReached?: () => void;
  /** Access to the scroll view (a multi-step form resets its position between steps). */
  scrollRef?: RefObject<ScrollViewInstance | null>;
  testID?: string;
}>;

const SCROLL_THROTTLE_MS = 200;

/** Page container: safe area, keyboard avoidance, centred column with a capped width. */
export function Screen({
  children,
  scroll = true,
  width = 'wide',
  contain = true,
  cap: capOverride,
  padded = true,
  safeTop = true,
  footer,
  refreshing,
  onRefresh,
  onEndReached,
  scrollRef,
  testID,
}: ScreenProps) {
  const styles = useStyles();
  const theme = useTheme();
  const { breakpoint } = useBreakpoint();
  const inner =
    width === 'wide'
      ? null
      : width === 'form'
        ? styles.form
        : width === 'narrow'
          ? styles.narrow
          : styles.auth;
  // Bleed screens carry their own paddings, so the cap is applied here instead of by `content`.
  const cap =
    !padded && contain && breakpoint !== 'phone'
      ? {
          width: '100%',
          maxWidth:
            capOverride ??
            (breakpoint === 'tablet'
              ? theme.layout.tabletContentWidth
              : theme.layout.maxContentWidth),
          alignSelf: 'center' as const,
        }
      : null;
  const content = (
    <View
      style={[
        styles.content,
        padded ? null : styles.bleed,
        cap,
        width === 'auth'
          ? styles.authOuter
          : width === 'form' || width === 'narrow'
            ? styles.formOuter
            : null,
      ]}
    >
      {inner ? <View style={inner}>{children}</View> : children}
    </View>
  );
  return (
    <SafeAreaView
      style={styles.safe}
      edges={safeTop ? ['top', 'left', 'right'] : ['left', 'right']}
      testID={testID}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={onEndReached ? SCROLL_THROTTLE_MS : undefined}
            onScroll={
              onEndReached
                ? ({ nativeEvent: { layoutMeasurement, contentOffset, contentSize } }) => {
                    const distance =
                      contentSize.height - layoutMeasurement.height - contentOffset.y;
                    if (distance < theme.layout.endReachedDistance) onEndReached();
                  }
                : undefined
            }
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
            <View
              style={[
                styles.footerInner,
                width === 'form' ? styles.footerForm : null,
                width === 'narrow' ? styles.footerNarrow : null,
                !padded && breakpoint === 'tablet' ? styles.footerTablet : null,
                !padded && capOverride && breakpoint !== 'phone' ? { maxWidth: capOverride } : null,
              ]}
            >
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
  scrollContent: { flexGrow: 1, alignItems: 'center', width: '100%' },
  content: {
    width: '100%',
    maxWidth: t.layout.maxContentWidth,
    flexGrow: 1,
    paddingHorizontal: t.layout.gutter,
    paddingVertical: t.spacing.lgx,
    gap: t.spacing.lg,
  },
  bleed: { width: '100%', maxWidth: '100%', paddingHorizontal: 0, paddingVertical: 0, gap: 0 },
  formOuter: { alignItems: 'center' },
  form: {
    width: '100%',
    maxWidth: t.layout.maxFormWidth,
    alignSelf: 'center',
    gap: t.spacing.xl,
  },
  narrow: {
    width: '100%',
    maxWidth: t.layout.accountMaxWidth,
    alignSelf: 'center',
    gap: t.spacing.xl,
  },
  authOuter: { justifyContent: 'center', alignItems: 'center' },
  auth: { width: '100%', maxWidth: t.layout.maxAuthWidth, gap: t.spacing.lg },
  footer: {
    alignItems: 'center',
    backgroundColor: t.colors.dock,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.dockBorder,
    ...webBlur('dock'),
  },
  footerInner: {
    width: '100%',
    maxWidth: t.layout.maxContentWidth,
    paddingHorizontal: t.layout.gutter,
    paddingVertical: t.spacing.md,
  },
  footerNarrow: { maxWidth: t.layout.accountMaxWidth, alignSelf: 'center' },
  footerTablet: { maxWidth: t.layout.tabletContentWidth },
  footerForm: {
    maxWidth: t.layout.maxFormWidth,
    alignSelf: 'center',
  },
}));
