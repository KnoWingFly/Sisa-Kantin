import { useEffect, type PropsWithChildren, type ReactNode } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, motion, useTheme } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { useOverlayStyles } from './overlayStyles';
import { useOverlayTransition } from './useOverlayTransition';

type BottomSheetProps = PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
  footer?: ReactNode;
  testID?: string;
}>;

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
  const { rendered, progress } = useOverlayTransition(visible, motion.slow);
  const drag = useSharedValue(0);
  const height = useSharedValue<number>(motion.sheetFallbackHeight);

  // A reopened sheet starts undragged.
  useEffect(() => {
    if (visible) drag.set(0);
  }, [visible, drag]);

  const pan = usePanGesture({
    runOnJS: true,
    enabled: !centered,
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
  const dialogStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: interpolate(progress.get(), [0, 1], [motion.modalScaleFrom, 1]) }],
  }));

  function measure(e: LayoutChangeEvent) {
    height.set(e.nativeEvent.layout.height);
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
