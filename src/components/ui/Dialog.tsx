import {
  Children,
  Fragment,
  isValidElement,
  useContext,
  useEffect,
  type PropsWithChildren,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, View, type LayoutChangeEvent } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, motion, useTheme, type ColorTokens } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { IconButton } from './IconButton';
import { useOverlayStyles } from './overlayStyles';
import { useOverlayTransition } from './useOverlayTransition';

type DialogProps = PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
  /**
   * Action buttons. On phones they share one full-width row under the sheet; on wide screens they
   * sit right-aligned under the card. Pass `block` on each Button so the phone row fills the width.
   */
  footer?: ReactNode;
  /** Pass false while a request runs, so the scrim and Escape cannot dismiss the dialog. */
  dismissable?: boolean;
  /** Icon tile before the title (admin dialogs). */
  icon?: IconName;
  iconTone?: 'primary' | 'danger';
  /** Small line under the title. */
  subtitle?: string;
  /** Adds a round close button at the top right. Kept for callers; every dialog now has one. */
  closeButton?: boolean;
  /** 'wide' is 520 instead of 440. */
  size?: 'md' | 'wide';
  /** The caller draws its own header (centered success dialogs); the title stays the accessible name. */
  hideHeader?: boolean;
  /** Content under the dialog card (a result card on the same scrim). */
  below?: ReactNode;
  testID?: string;
}>;

const TONES: Record<'primary' | 'danger', { bg: keyof ColorTokens; fg: keyof ColorTokens }> = {
  primary: { bg: 'primarySoft', fg: 'primaryText' },
  danger: { bg: 'dangerSoft', fg: 'danger' },
};

/**
 * Confirmation dialog. Phones get the same bottom sheet as the settings sheets: a grabber, a title
 * row with close, compact content and a pinned action row, dismissed by dragging, the scrim, back
 * or Escape. Tablet and desktop get a centred card that fades and scales in from 0.96. The card
 * sizes to its content and caps at 90% of the viewport; the body is the only part that can scroll,
 * so the title and actions are never cut off. No motion with reduced motion.
 */
export function Dialog({
  visible,
  title,
  onClose,
  footer,
  dismissable = true,
  icon,
  iconTone = 'primary',
  subtitle,
  size = 'md',
  below,
  hideHeader = false,
  testID,
  children,
}: DialogProps) {
  const { t } = useTranslation();
  const o = useOverlayStyles();
  const styles = useStyles();
  // Read the context directly: the sheet still works (with zero insets) when a caller renders it
  // outside a SafeAreaProvider, as the unit tests do.
  const insets = useContext(SafeAreaInsetsContext);
  const theme = useTheme();
  const centered = useBreakpoint().wide;
  const { rendered, progress } = useOverlayTransition(visible, motion.slow);
  const drag = useSharedValue(0);
  const height = useSharedValue<number>(motion.sheetFallbackHeight);

  // A reopened sheet starts undragged.
  useEffect(() => {
    if (visible) drag.set(0);
  }, [visible, drag]);

  const close = () => {
    if (dismissable) onClose();
  };

  const pan = usePanGesture({
    runOnJS: true,
    enabled: !centered && dismissable,
    activeOffsetY: motion.sheetDragActivate,
    failOffsetX: [-motion.sheetDragCancelX, motion.sheetDragCancelX],
    onUpdate: (e) => {
      drag.set(Math.max(0, e.translationY));
    },
    onDeactivate: (e) => {
      // Velocity-based dismiss; otherwise snap back.
      if (e.translationY > motion.sheetCloseDistance || e.velocityY > motion.sheetCloseVelocity) {
        onClose();
      } else {
        drag.set(withSpring(0, motion.snapSpring));
      }
    },
  });

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: progress.get() * (1 - Math.min(1, drag.get() / Math.max(1, height.get()))),
  }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.get()) * height.get() + drag.get() }],
  }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: interpolate(progress.get(), [0, 1], [motion.modalScaleFrom, 1]) }],
  }));

  function measure(e: LayoutChangeEvent) {
    height.set(e.nativeEvent.layout.height);
  }

  const tone = TONES[iconTone];
  const header = hideHeader ? null : (
    <View style={styles.header}>
      {icon ? (
        <View style={[styles.tile, { backgroundColor: theme.colors[tone.bg] }]}>
          <Icon name={icon} size="md" color={tone.fg} />
        </View>
      ) : null}
      <View style={styles.titleBlock}>
        <AppText variant="titleLg" role="heading" aria-level={2} numberOfLines={2}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="labelSm" color="textMuted" numberOfLines={2}>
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
  );

  const body = (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {children}
        {below ? <View style={styles.below}>{below}</View> : null}
      </ScrollView>
      {footer ? (
        <View style={centered ? styles.actionsWide : styles.actionsSheet}>
          {centered
            ? footer
            : flattenActions(footer).map((child, index) => (
                <View key={index} style={styles.action}>
                  {child}
                </View>
              ))}
        </View>
      ) : null}
    </>
  );

  if (centered) {
    return (
      <Modal
        visible={rendered}
        onRequestClose={close}
        animationType="none"
        transparent
        statusBarTranslucent
      >
        <View style={[o.centered, styles.root]}>
          <Animated.View style={[o.backdrop, styles.fill, scrimStyle]} />
          <Pressable
            style={o.press}
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          />
          <Animated.View
            style={[styles.dialog, size === 'wide' ? styles.wide : null, cardStyle]}
            role="dialog"
            aria-modal
            aria-label={title}
            testID={testID}
          >
            {header}
            {body}
          </Animated.View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal
      visible={rendered}
      onRequestClose={close}
      animationType="none"
      transparent
      statusBarTranslucent
    >
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[o.backdrop, styles.fill, scrimStyle]} />
        <View style={[styles.fill, styles.end]}>
          <Pressable
            style={o.press}
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          />
          <Animated.View
            style={[
              styles.sheet,
              { paddingBottom: (insets?.bottom ?? 0) + theme.spacing.lg },
              sheetStyle,
            ]}
            onLayout={measure}
            role="dialog"
            aria-modal
            aria-label={title}
            testID={testID}
          >
            <GestureDetector gesture={pan}>
              <View style={styles.grab}>
                <View style={styles.handle} aria-hidden />
                {header}
              </View>
            </GestureDetector>
            {body}
          </Animated.View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

/** Footer fragments hold several buttons; the phone action row needs each one as its own cell. */
function flattenActions(node: ReactNode): ReactNode[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? flattenActions(child.props.children)
      : [child],
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1 },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  end: { justifyContent: 'flex-end', alignItems: 'center' },
  // Phone sheet.
  sheet: {
    width: '100%',
    maxWidth: t.layout.columnWidth,
    maxHeight: t.layout.maxSheetHeight,
    backgroundColor: t.colors.surface,
    borderTopLeftRadius: t.radius.sheet,
    borderTopRightRadius: t.radius.sheet,
    paddingTop: t.spacing.sm,
    paddingHorizontal: t.layout.gutter,
    gap: t.spacing.md,
    ...t.floating,
  },
  grab: { gap: t.spacing.sm, paddingBottom: t.spacing.xs },
  handle: {
    alignSelf: 'center',
    width: t.spacing.xxxl,
    height: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.borderInput,
  },
  // Wide centred card.
  dialog: {
    width: '100%',
    maxWidth: t.layout.dialogWidth,
    // The centred scrim already pads by the gutter: 100% of what is left keeps a real margin
    // around the card on every viewport, unlike a nested 90% that used to clip the footer.
    maxHeight: '100%',
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.sheet,
    padding: t.spacing.xl,
    gap: t.spacing.lg,
    ...t.floating,
  },
  wide: { maxWidth: t.layout.dialogWideWidth },
  header: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  titleBlock: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  tile: {
    width: t.layout.iconTile,
    height: t.layout.iconTile,
    borderRadius: t.radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  content: { gap: t.spacing.md },
  below: { gap: t.spacing.md },
  actionsSheet: { flexDirection: 'row', alignItems: 'stretch', gap: t.spacing.sm },
  action: { flex: 1, minWidth: 0 },
  actionsWide: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: t.spacing.sm,
  },
}));
