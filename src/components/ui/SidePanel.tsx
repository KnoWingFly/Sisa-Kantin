import type { PropsWithChildren, ReactNode, RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Modal,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { makeStyles, motion, useTheme } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { useOverlayStyles } from './overlayStyles';
import { useOverlayTransition } from './useOverlayTransition';

type SidePanelProps = PropsWithChildren<{
  visible: boolean;
  title: string;
  subtitle?: string;
  /** Small line with a dot above the title. */
  eyebrow?: string;
  onClose: () => void;
  /** Sticky actions at the bottom (primary and cancel). */
  footer?: ReactNode;
  /** Pass false while a request runs so Escape and the scrim cannot dismiss the panel. */
  dismissable?: boolean;
  /** Scrolls the panel body (the form scrolls back to the first field after a failed submit). */
  scrollRef?: RefObject<ScrollViewInstance | null>;
  testID?: string;
}>;

/**
 * Admin form panel: slides in on the right, 480 wide, from 1024px up, over a fading scrim; a
 * full-screen sheet below that fades in. Escape (web) and the close button dismiss it. No motion
 * with reduced motion.
 */
export function SidePanel({
  visible,
  title,
  subtitle,
  eyebrow,
  onClose,
  footer,
  dismissable = true,
  scrollRef,
  testID,
  children,
}: SidePanelProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const o = useOverlayStyles();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const wide = width >= theme.layout.wideBreakpoint;
  const close = () => {
    if (dismissable) onClose();
  };
  const { rendered, progress } = useOverlayTransition(visible, motion.slow);
  const panelWidth = theme.layout.panelWidth;
  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (1 - progress.get()) * panelWidth }],
  }));
  const content = (
    <>
      <View style={[o.header, styles.header]}>
        <View style={o.title}>
          {eyebrow ? (
            <View style={styles.eyebrow}>
              <View style={styles.eyebrowDot} />
              <AppText variant="captionXs" color="textMuted" style={styles.upper}>
                {eyebrow}
              </AppText>
            </View>
          ) : null}
          <AppText variant="titleLg" role="heading" aria-level={2}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="labelSm" color="textMuted">
              {subtitle}
            </AppText>
          ) : null}
        </View>
        <IconButton
          icon="x"
          accessibilityLabel={t('common.close')}
          onPress={close}
          disabled={!dismissable}
        />
      </View>
      <ScrollView ref={scrollRef} style={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.content}>{children}</View>
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </>
  );
  return (
    <Modal
      visible={rendered}
      onRequestClose={close}
      animationType="none"
      transparent
      statusBarTranslucent
    >
      <View style={[styles.root, wide ? o.right : null]}>
        <Animated.View style={[o.backdrop, styles.fill, scrimStyle]} />
        {wide ? (
          <Pressable
            style={o.press}
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          />
        ) : null}
        {wide ? (
          <Animated.View
            style={[styles.panel, styles.panelWide, slideStyle]}
            role="dialog"
            aria-modal
            aria-label={title}
            testID={testID}
          >
            {content}
          </Animated.View>
        ) : (
          <Animated.View style={[styles.panel, scrimStyle]}>
            <SafeAreaView
              style={styles.panel}
              role="dialog"
              aria-modal
              aria-label={title}
              testID={testID}
            >
              {content}
            </SafeAreaView>
          </Animated.View>
        )}
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1 },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  panel: { flex: 1, backgroundColor: t.colors.surface, width: '100%' },
  panelWide: { maxWidth: t.layout.panelWidth, ...t.floating },
  header: { padding: t.spacing.xl, paddingBottom: t.spacing.md, alignItems: 'flex-start' },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  eyebrowDot: {
    width: t.spacing.sm - t.spacing.xs / 2,
    height: t.spacing.sm - t.spacing.xs / 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primaryBright,
  },
  upper: { textTransform: 'uppercase' },
  scroll: { flex: 1 },
  content: { padding: t.spacing.xl, paddingTop: t.spacing.sm, gap: t.spacing.lg },
  footer: { padding: t.spacing.xl, gap: t.spacing.sm },
}));
