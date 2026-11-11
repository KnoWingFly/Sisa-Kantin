import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText, easeOut, useMotionEnabled } from '@/components';
import { makeStyles, useTheme } from '@/theme';

import { SPLASH_MARK_SIZE, SPLASH_MARK_SOURCE } from './mark';

/**
 * In-app launch splash (all platforms): the brand mark and wordmark on the splash background,
 * visible from the first painted frame and about one second of motion once `ready` is true. The
 * mark stays opaque the whole time because the native splash shows the same image. It owns hiding
 * the native splash: that happens after its first layout (the overlay is already identical), so the
 * brand is continuous while language, theme, fonts, the onboarding flag and the saved session load.
 * Motion is skipped (opacity cross-fade only) when the device asks for reduced motion.
 */
export function LaunchSplash({ ready = true }: { ready?: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const [done, setDone] = useState(false);
  const nativeHidden = useRef(false);

  const mark = useSharedValue(motionEnabled ? 0 : 1);
  const word = useSharedValue(motionEnabled ? 0 : 1);
  const exit = useSharedValue(1);

  const finish = useCallback(() => setDone(true), []);

  const hideNative = useCallback(() => {
    if (nativeHidden.current) return;
    nativeHidden.current = true;
    void SplashScreen.hideAsync().catch(() => {
      // Already hidden (e.g. a development reload): nothing to do.
    });
  }, []);

  // The overlay is painted the moment it lays out; only then is it safe to drop the native image.
  const onLayout = useCallback(() => hideNative(), [hideNative]);

  useEffect(() => {
    // Safety net for platforms where onLayout is delayed by the native splash.
    const timer = setTimeout(hideNative, 600);
    return () => clearTimeout(timer);
  }, [hideNative]);

  useEffect(() => {
    setStatusBarStyle('light');
    return () => setStatusBarStyle(theme.scheme === 'dark' ? 'light' : 'dark');
  }, [theme.scheme]);

  useEffect(() => {
    if (!ready) return;
    const m = theme.motion;
    mark.set(
      motionEnabled ? withTiming(1, { duration: m.splashMarkMs, easing: easeOut }) : 1,
    );
    word.set(
      motionEnabled
        ? withDelay(
            m.splashWordDelayMs,
            withTiming(1, { duration: m.splashWordMs, easing: easeOut }),
          )
        : 1,
    );
    const hold = motionEnabled ? m.splashMarkMs + m.splashHoldMs : 360;
    exit.set(
      withDelay(
        hold,
        withTiming(
          0,
          { duration: motionEnabled ? m.splashExitMs : 160, easing: easeOut },
          (finished) => {
            if (finished) scheduleOnRN(finish);
          },
        ),
      ),
    );
  }, [
    exit,
    finish,
    mark,
    motionEnabled,
    ready,
    theme.motion,
    word,
  ]);

  // The mark never fades: the native splash shows the same image, so fading it in would blink.
  // Only a subtle scale is animated instead.
  const markStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.98 + mark.get() * 0.02 }],
  }));
  const wordStyle = useAnimatedStyle(() => ({
    opacity: word.get(),
    transform: [{ translateY: (1 - word.get()) * theme.motion.entranceRise }],
  }));
  const exitStyle = useAnimatedStyle(() => ({ opacity: exit.get() }));

  if (done) return null;

  return (
    <Animated.View
      accessibilityLabel={t('common.brand')}
      accessible
      onLayout={onLayout}
      pointerEvents="auto"
      style={[styles.root, exitStyle]}
      testID="launch-splash"
    >
      <Animated.View style={[styles.mark, markStyle]}>
        <Image
          accessibilityIgnoresInvertColors
          contentFit="contain"
          source={SPLASH_MARK_SOURCE}
          style={styles.markImage}
        />
      </Animated.View>
      <Animated.View style={[styles.word, wordStyle]}>
        <AppText color="onHero" numberOfLines={1} variant="metricLg">
          {t('common.brand')}
        </AppText>
      </Animated.View>
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  root: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.splashBg,
    zIndex: t.layout.floatLayer + 10,
  },
  mark: {
    width: SPLASH_MARK_SIZE,
    height: SPLASH_MARK_SIZE,
  },
  markImage: { width: '100%', height: '100%' },
  // Sits below the mark without moving it: the native splash centres the same image.
  word: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    marginTop: SPLASH_MARK_SIZE / 2 + t.spacing.md,
    alignItems: 'center',
    paddingHorizontal: t.spacing.xl,
  },
}));
