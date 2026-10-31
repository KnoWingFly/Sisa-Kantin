import { useEffect, useState, type PropsWithChildren, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, View, type LayoutChangeEvent } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, motion, useTheme } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { useOverlayStyles } from './overlayStyles';
import { useMotionEnabled } from './useMotion';

type BottomSheetProps = PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
  footer?: ReactNode;
  testID?: string;
}>;

/** Drag distance (px) or downward speed (px/s) that closes the sheet. */
const CLOSE_DISTANCE = 120;
const CLOSE_VELOCITY = 900;
/** Used until the panel has been measured. */
const FALLBACK_HEIGHT = 600;
const DIALOG_SCALE_FROM = 0.96;

/**
 * Phones: a sheet that slides up from the bottom; drag the handle or the title down (or tap the
 * scrim, press back/Escape, or the close button) to close it. Tablet and desktop: a centered modal
 * that fades and scales in. Reduced motion turns the animations off. The Modal stays mounted
 * until the closing animation has finished, so it never vanishes mid-slide.
 */
export function BottomSheet({
  visible,
  title,
  onClose,
  footer,
  testID,
  children,
}: BottomSheetProps) {
  const { t } = useTranslation();
  const o = useOverlayStyles();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const centered = useBreakpoint().wide;
  const animate = useMotionEnabled();
  const [rendered, setRendered] = useState(visible);
  // Mount as soon as it should show (state update during render, React's documented pattern).
  if (visible && !rendered) setRendered(true);

  const progress = useSharedValue(0);
  const drag = useSharedValue(0);
  const height = useSharedValue(FALLBACK_HEIGHT);

  useEffect(() => {
    if (visible) {
      drag.value = 0;
      progress.value = animate
        ? withTiming(1, { duration: motion.slow, easing: Easing.out(Easing.cubic) })
        : 1;
      return;
    }
    const finish = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(setRendered, false);
    };
    progress.value = withTiming(0, { duration: animate ? motion.base : 0 }, finish);
  }, [visible, animate, progress, drag]);

  const pan = usePanGesture({
    runOnJS: true,
    enabled: !centered,
    activeOffsetY: 8,
    failOffsetX: [-24, 24],
    onUpdate: (e) => {
      drag.value = Math.max(0, e.translationY);
    },
    onDeactivate: (e) => {
      if (e.translationY > CLOSE_DISTANCE || e.velocityY > CLOSE_VELOCITY) onClose();
      else drag.value = withSpring(0, { damping: 20, stiffness: 220 });
    },
  });

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: progress.value * (1 - Math.min(1, drag.value / Math.max(1, height.value))),
  }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * height.value + drag.value }],
  }));
  const dialogStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: interpolate(progress.value, [0, 1], [DIALOG_SCALE_FROM, 1]) }],
  }));

  function measure(e: LayoutChangeEvent) {
    height.value = e.nativeEvent.layout.height;
  }

  const header = (
    <View style={styles.grab}>
      {centered ? null : <View style={styles.handle} aria-hidden />}
      <View style={o.header}>
        <AppText variant="titleLg" role="heading" aria-level={2} style={o.title}>
          {title}
        </AppText>
        <IconButton icon="x" accessibilityLabel={t('common.close')} onPress={onClose} />
      </View>
    </View>
  );

  const body = (
    <>
      <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.content}>{children}</View>
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </>
  );

  return (
    <Modal
      visible={rendered}
      onRequestClose={onClose}
      animationType="none"
      transparent
      statusBarTranslucent
    >
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[o.backdrop, styles.fill, scrimStyle]} />
        <View style={[styles.fill, centered ? o.centered : o.end]}>
          <Pressable
            style={o.press}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          />
          {centered ? (
            <Animated.View
              style={[styles.dialog, dialogStyle]}
              role="dialog"
              aria-modal
              aria-label={title}
              testID={testID}
            >
              {header}
              {body}
            </Animated.View>
          ) : (
            <Animated.View
              style={[
                styles.panel,
                { paddingBottom: insets.bottom + theme.spacing.lg },
                sheetStyle,
              ]}
              onLayout={measure}
              role="dialog"
              aria-modal
              aria-label={title}
              testID={testID}
            >
              <GestureDetector gesture={pan}>{header}</GestureDetector>
              {body}
            </Animated.View>
          )}
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1 },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  panel: {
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
  dialog: {
    width: '100%',
    maxWidth: t.layout.dialogWideWidth,
    maxHeight: t.layout.maxSheetHeight,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.sheet,
    padding: t.spacing.xl,
    gap: t.spacing.md,
    ...t.floating,
  },
  // The drag area: handle plus title row, padded so it is easy to grab.
  grab: { gap: t.spacing.sm, paddingBottom: t.spacing.xs },
  handle: {
    alignSelf: 'center',
    width: t.spacing.xxxl,
    height: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.borderInput,
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { gap: t.spacing.sm, paddingBottom: t.spacing.sm },
  footer: { gap: t.spacing.sm },
}));
