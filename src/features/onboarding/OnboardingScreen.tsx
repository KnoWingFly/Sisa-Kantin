import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BackHandler,
  Platform,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  Button,
  Icon,
  IconButton,
  Wordmark,
  easeOut,
  useMotionEnabled,
} from '@/components';
import type { IconName } from '@/components';
import { homeRouteFor } from '@/features/auth/guards';
import { useSession } from '@/features/auth/SessionProvider';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { makeStyles, useTheme } from '@/theme';

import { useOnboarding } from './OnboardingProvider';
import { OnboardingScene } from './OnboardingScene';
import { StepRail } from './StepRail';
import { ONBOARDING_SLIDES, type OnboardingSlide, type OnboardingSlideKey } from './slides';

/**
 * First-run guide: three swipeable steps around a fixed brand stage.
 *
 * Phone stacks the gradient stage over the copy; tablet frames a 40/60 split; desktop runs a
 * full-bleed 46/54 split with a calm reading column. The stage keeps all three drawn scenes stacked
 * and crossfades them with the swipe. The final step's CTA marks the guide seen and opens sign-up.
 * Opened from Akun (signed in) the guide shows only the rail and a back control; opened from the
 * debug action on the auth screen it keeps the CTA.
 */
export function OnboardingScreen() {
  const { session, profile } = useSession();
  const params = useLocalSearchParams();
  const fromAccount = params.from === 'account' && session !== null;
  const fromAuth = params.from === 'auth' && session === null;

  if (session && !fromAccount) {
    return <Redirect href={homeRouteFor(profile?.role ?? null)} />;
  }

  return <OnboardingPager fromAccount={fromAccount} fromAuth={fromAuth} />;
}

function OnboardingPager({ fromAccount, fromAuth }: { fromAccount: boolean; fromAuth: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const { markSeen } = useOnboarding();
  const { profile } = useSession();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { breakpoint } = useBreakpoint();
  const isDesktop = breakpoint === 'desktop';
  const split = breakpoint !== 'phone';
  const lastIndex = ONBOARDING_SLIDES.length - 1;
  useDocumentTitle(t('onboarding.title'));

  const [index, setIndex] = useState(0);
  const [pagerWidth, setPagerWidth] = useState(() => Math.max(1, Math.round(windowWidth)));
  const [pagerHeight, setPagerHeight] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollX = useSharedValue(0);
  const activeIndex = useSharedValue(0);
  const targetIndex = useSharedValue(-1);

  const tabletInnerWidth = Math.max(
    320,
    Math.min(windowWidth, theme.layout.tabletContentWidth) - theme.layout.onboardingFrameInset * 2,
  );
  const stageWidth = Math.round(
    (isDesktop ? windowWidth : tabletInnerWidth) *
      ((isDesktop ? theme.layout.onboardingStageShare : theme.layout.onboardingStageTabletShare) /
        100),
  );
  const stagePadding = isDesktop ? theme.layout.onboardingStagePadding : theme.spacing.xl;
  const sceneSize = split
    ? Math.max(
        150,
        Math.min(
          theme.layout.onboardingSceneMax,
          stageWidth - stagePadding * 2,
          windowHeight - (isDesktop ? 220 : 190),
        ),
      )
    : 0;

  const phoneStageHeight = Math.round(
    Math.min(
      theme.layout.onboardingPhoneStageMax,
      Math.max(
        theme.layout.onboardingPhoneStageMin,
        windowHeight * theme.layout.onboardingPhoneStageRatio,
      ),
    ),
  );
  const phoneSceneSize = Math.max(110, Math.min(windowWidth - 72, phoneStageHeight - 66, 320));

  const stepLabels = ONBOARDING_SLIDES.map((slide) => t(slide.stepKey));
  const stepCounter = t('onboarding.slideLabel', {
    current: index + 1,
    total: ONBOARDING_SLIDES.length,
  });
  const isLast = index === lastIndex;

  const goTo = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(lastIndex, next));
      if (clamped === index) return;
      if (pagerWidth <= 0) {
        setIndex(clamped);
        return;
      }
      targetIndex.set(motionEnabled ? clamped : -1);
      if (!motionEnabled) {
        activeIndex.set(clamped);
        setIndex(clamped);
        scrollX.set(clamped * pagerWidth);
      }
      scrollRef.current?.scrollTo({ animated: motionEnabled, x: clamped * pagerWidth, y: 0 });
    },
    [activeIndex, index, lastIndex, motionEnabled, pagerWidth, scrollX, targetIndex],
  );

  const finish = useCallback(async () => {
    if (finishing) return;
    setFinishing(true);
    await markSeen();
    router.replace('/sign-up');
  }, [finishing, markSeen]);

  const onContinue = useCallback(() => {
    if (index < lastIndex) goTo(index + 1);
    else void finish();
  }, [finish, goTo, index, lastIndex]);

  const leaveGuide = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(homeRouteFor(profile?.role ?? null));
  }, [profile?.role]);

  const onPagerLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    const nextWidth = Math.round(width);
    const nextHeight = Math.round(height);
    if (nextWidth > 0) {
      setPagerWidth((current) => (Math.abs(nextWidth - current) > 1 ? nextWidth : current));
    }
    if (nextHeight > 0) {
      setPagerHeight((current) => (Math.abs(nextHeight - current) > 1 ? nextHeight : current));
    }
  }, []);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.set(event.contentOffset.x);
    },
  });

  // Follow a real swipe, but wait for the target of a rail/arrow jump so the CTA cannot flash
  // through the steps in between.
  useAnimatedReaction(
    () => (pagerWidth > 0 ? Math.round(scrollX.get() / pagerWidth) : 0),
    (next) => {
      if (next < 0 || next > lastIndex) return;
      const target = targetIndex.get();
      if (target >= 0) {
        if (next === target) {
          targetIndex.set(-1);
          activeIndex.set(next);
          runOnJS(setIndex)(next);
        }
        return;
      }
      if (next !== activeIndex.get()) {
        activeIndex.set(next);
        runOnJS(setIndex)(next);
      }
    },
    [lastIndex, pagerWidth],
  );

  const onScrollBeginDrag = useCallback(() => {
    // A user drag cancels any pending programmatic target.
    targetIndex.set(-1);
  }, [targetIndex]);

  // Fallback for platforms whose smooth programmatic scroll does not drive the reaction above.
  const onMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (pagerWidth <= 0) return;
      const next = Math.round(event.nativeEvent.contentOffset.x / pagerWidth);
      if (next < 0 || next > lastIndex) return;
      targetIndex.set(-1);
      activeIndex.set(next);
      setIndex(next);
    },
    [activeIndex, lastIndex, pagerWidth, targetIndex],
  );

  // A resize (rotation, browser window) changes the page width; realign without animation.
  const previousWidth = useRef(pagerWidth);
  useEffect(() => {
    if (previousWidth.current === pagerWidth) return;
    previousWidth.current = pagerWidth;
    targetIndex.set(-1);
    activeIndex.set(index);
    if (pagerWidth > 0) {
      scrollX.set(index * pagerWidth);
      scrollRef.current?.scrollTo({ animated: false, x: index * pagerWidth, y: 0 });
    }
  }, [activeIndex, index, pagerWidth, scrollX, targetIndex]);

  // Web: the arrow keys move between steps.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handler = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      goTo(index + (event.key === 'ArrowRight' ? 1 : -1));
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [goTo, index]);

  // Android: back steps through the slides; step 1 keeps the platform behaviour.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (index === 0) return false;
      goTo(index - 1);
      return true;
    });
    return () => subscription.remove();
  }, [goTo, index]);

  const pager = (
    <View onLayout={onPagerLayout} style={styles.pager}>
      {pagerWidth > 0 && pagerHeight > 0 ? (
        <Animated.ScrollView
          bounces={false}
          decelerationRate="fast"
          horizontal
          onMomentumScrollEnd={onMomentumScrollEnd}
          onScroll={onScroll}
          onScrollBeginDrag={onScrollBeginDrag}
          pagingEnabled
          ref={scrollRef}
          scrollEventThrottle={16}
          showsHorizontalScrollIndicator={false}
          style={styles.flex}
        >
          {ONBOARDING_SLIDES.map((slide, slideIndex) => (
            <OnboardingCopyPage
              active={slideIndex === index}
              height={pagerHeight}
              key={slide.key}
              motionEnabled={motionEnabled}
              pageWidth={pagerWidth}
              showPoints={split}
              slide={slide}
              topAligned={!split}
            />
          ))}
        </Animated.ScrollView>
      ) : null}
    </View>
  );

  const rail = (
    <StepRail
      index={index}
      labels={stepLabels}
      onSelect={goTo}
      pageLabel={stepCounter}
      pageWidth={pagerWidth}
      scrollX={scrollX}
      segmentLabel={(step) => t('onboarding.goToSlide', { index: step + 1 })}
      variant={split ? 'full' : 'compact'}
    />
  );

  const cta = (block: boolean) =>
    fromAccount ? null : (
      <Button
        block={block}
        disabled={finishing}
        icon={isLast ? 'check' : 'arrow-right'}
        iconEnd
        label={isLast ? t('onboarding.start') : t('onboarding.next')}
        loading={finishing}
        onPress={onContinue}
        pill
        testID="onboarding-start"
      />
    );

  const back = (tone: 'neutral' | 'hero') =>
    fromAccount || fromAuth ? (
      <IconButton
        accessibilityLabel={t('common.back')}
        icon="arrow-left"
        onPress={leaveGuide}
        testID="onboarding-back"
        tone={tone}
      />
    ) : null;

  const stage = (width: number) => (
    <LinearGradient
      colors={[theme.colors.heroFrom, theme.colors.heroTo]}
      end={{ x: 1, y: 1 }}
      start={{ x: 0, y: 0 }}
      style={[styles.splitStage, { padding: stagePadding, width }]}
    >
      <View style={styles.stageHead}>
        <Wordmark onHero />
      </View>

      <View style={styles.sceneStack}>
        {ONBOARDING_SLIDES.map((slide, slideIndex) => (
          <StageScene
            active={slideIndex === index}
            index={slideIndex}
            key={slide.key}
            pageWidth={pagerWidth}
            scene={slide.key}
            sceneSize={sceneSize}
            scrollX={scrollX}
          />
        ))}
      </View>

      <View style={styles.stageFoot}>
        <AppText color="onHeroMuted" numberOfLines={2} style={styles.flex} variant="labelSm">
          {t('onboarding.tagline')}
        </AppText>
        <AppText color="onHeroMuted" style={styles.tabular} variant="labelSm">
          {`${pad(index + 1)} / ${pad(ONBOARDING_SLIDES.length)}`}
        </AppText>
      </View>
    </LinearGradient>
  );

  const paneBody = (
    <>
      <View style={styles.paneTop}>
        <View style={styles.paneTopLeft}>
          {back('neutral')}
          <AppText color="textMuted" style={styles.kicker} variant="labelSm">
            {t('onboarding.title')}
          </AppText>
        </View>
      </View>

      {pager}

      <View style={styles.paneFoot}>
        {rail}
        {cta(false)}
      </View>
    </>
  );

  if (split) {
    return (
      <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.safe}>
        <View style={isDesktop ? styles.desktopOuter : styles.tabletOuter}>
          <View style={isDesktop ? styles.splitRow : styles.tabletFrame}>
            {stage(stageWidth)}
            <View style={styles.pane}>
              <View style={styles.paneColumn}>{paneBody}</View>
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.safe}>
      <View style={styles.flex}>
        <LinearGradient
          colors={[theme.colors.heroFrom, theme.colors.heroTo]}
          end={{ x: 1, y: 1 }}
          start={{ x: 0, y: 0 }}
          style={[styles.phoneStage, { height: phoneStageHeight }]}
        >
          <View style={styles.phoneStageHead}>
            <Wordmark onHero />
            {back('hero')}
          </View>
          <View style={styles.sceneStack}>
            {ONBOARDING_SLIDES.map((slide, slideIndex) => (
              <StageScene
                active={slideIndex === index}
                index={slideIndex}
                key={slide.key}
                pageWidth={pagerWidth}
                scene={slide.key}
                sceneSize={phoneSceneSize}
                scrollX={scrollX}
              />
            ))}
          </View>
        </LinearGradient>

        <View style={styles.phoneBody}>
          {pager}
          <View style={styles.phoneFoot}>
            {rail}
            {cta(true)}
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

/** One fixed-height scene in the stage stack; opacity, lift and scale follow the swipe. */
function StageScene({
  active,
  index,
  pageWidth,
  scene,
  sceneSize,
  scrollX,
}: {
  active: boolean;
  index: number;
  pageWidth: number;
  scene: OnboardingSlideKey;
  sceneSize: number;
  scrollX: SharedValue<number>;
}) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const entrance = useSharedValue(motionEnabled ? 0 : 1);

  useEffect(() => {
    if (!motionEnabled) {
      entrance.set(1);
      return;
    }
    entrance.set(
      withTiming(1, { duration: theme.motion.onboardingSceneEntranceMs, easing: easeOut }),
    );
    return () => cancelAnimation(entrance);
  }, [entrance, motionEnabled, theme.motion.onboardingSceneEntranceMs]);

  const sceneStyle = useAnimatedStyle(() => {
    const distance = pageWidth > 0 ? scrollX.get() / pageWidth - index : 0;
    const near = Math.max(0, 1 - Math.abs(distance));
    const enter = entrance.get();
    const from = theme.motion.onboardingSceneScaleFrom;
    return {
      opacity: near * enter,
      transform: [
        { translateX: -distance * sceneSize * theme.motion.onboardingSceneParallax },
        {
          translateY:
            (1 - near) * theme.motion.onboardingSceneRise +
            (1 - enter) * theme.motion.onboardingSceneRise,
        },
        { scale: from + (1 - from) * near * enter },
      ],
    };
  });

  return (
    <Animated.View style={[styles.sceneLayer, sceneStyle]}>
      <OnboardingScene active={active} size={sceneSize} slide={scene} />
    </Animated.View>
  );
}

/** Copy for one step. The title leads, the body follows, both rise on activation. */
function OnboardingCopyPage({
  active,
  height,
  motionEnabled,
  pageWidth,
  showPoints,
  slide,
  topAligned,
}: {
  active: boolean;
  height: number;
  motionEnabled: boolean;
  pageWidth: number;
  showPoints: boolean;
  slide: OnboardingSlide;
  topAligned: boolean;
}) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const titleProgress = useSharedValue(active && !motionEnabled ? 1 : 0);
  const bodyProgress = useSharedValue(active && !motionEnabled ? 1 : 0);

  useEffect(() => {
    if (!active) {
      titleProgress.set(0);
      bodyProgress.set(0);
      return;
    }
    if (!motionEnabled) {
      titleProgress.set(1);
      bodyProgress.set(1);
      return;
    }
    titleProgress.set(withTiming(1, { duration: theme.motion.onboardingCopyMs, easing: easeOut }));
    bodyProgress.set(
      withDelay(
        theme.motion.onboardingCopyStaggerMs,
        withTiming(1, { duration: theme.motion.onboardingCopyMs, easing: easeOut }),
      ),
    );
  }, [
    active,
    bodyProgress,
    motionEnabled,
    theme.motion.onboardingCopyMs,
    theme.motion.onboardingCopyStaggerMs,
    titleProgress,
  ]);

  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleProgress.get(),
    transform: [{ translateY: (1 - titleProgress.get()) * theme.motion.onboardingCopyRise }],
  }));

  const bodyStyle = useAnimatedStyle(() => ({
    opacity: bodyProgress.get(),
    transform: [{ translateY: (1 - bodyProgress.get()) * theme.motion.onboardingCopyRise }],
  }));

  return (
    <View style={[styles.page, topAligned ? styles.pageTop : null, { width: pageWidth, height }]}>
      <View style={styles.copy}>
        <Animated.View style={titleStyle}>
          <View style={styles.eyebrow}>
            <View style={styles.eyebrowRule} />
            <AppText color="primaryText" style={styles.eyebrowText} variant="labelSm">
              {t(slide.stepKey)}
            </AppText>
          </View>
          <AppText
            aria-level={2}
            role="heading"
            style={styles.title}
            variant={showPoints ? 'metricXl' : 'metricLg'}
          >
            {t(slide.titleKey)}
          </AppText>
        </Animated.View>

        <Animated.View style={bodyStyle}>
          <AppText color="textMuted" style={styles.body} variant="body">
            {t(slide.bodyKey)}
          </AppText>

          {showPoints ? (
            <View style={styles.points}>
              {POINTS.map((point) => (
                <View key={point.key} style={styles.pointChip}>
                  <Icon color="primaryText" name={point.icon} size="xs" />
                  <AppText color="primaryText" variant="labelSm">
                    {t(point.key)}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}
        </Animated.View>
      </View>
    </View>
  );
}

const POINTS = [
  { key: 'onboarding.points.price', icon: 'tag' },
  { key: 'onboarding.points.portion', icon: 'package' },
  { key: 'onboarding.points.code', icon: 'qr-code' },
] as const satisfies readonly { key: string; icon: IconName }[];

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

const useStyles = makeStyles((t) => ({
  safe: { flex: 1, backgroundColor: t.colors.bg },
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },

  desktopOuter: { flex: 1, width: '100%' },
  splitRow: { flex: 1, flexDirection: 'row' },
  tabletOuter: { flex: 1, padding: t.layout.onboardingFrameInset },
  tabletFrame: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: t.layout.onboardingFrameRadius,
    overflow: 'hidden',
    backgroundColor: t.colors.bg,
  },

  splitStage: { overflow: 'hidden', justifyContent: 'space-between' },
  stageHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stageFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    zIndex: 2,
  },
  sceneStack: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sceneLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },

  pane: { flex: 1, justifyContent: 'center', paddingHorizontal: t.spacing.xxl },
  paneColumn: {
    flex: 1,
    width: '100%',
    maxWidth: t.layout.onboardingPaneMaxWidth,
    alignSelf: 'center',
  },
  paneTop: {
    minHeight: t.layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  paneTopLeft: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  kicker: { letterSpacing: 1.6, textTransform: 'uppercase' },
  pager: { flex: 1, width: '100%' },
  paneFoot: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: t.spacing.xxl,
    paddingTop: t.spacing.sm,
    paddingBottom: t.spacing.sm,
  },

  phoneStage: { overflow: 'hidden', paddingHorizontal: t.spacing.xl, paddingTop: t.spacing.md },
  phoneStageHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  phoneBody: { flex: 1, paddingHorizontal: t.spacing.xl },
  phoneFoot: { gap: t.spacing.md, paddingBottom: t.spacing.md, paddingTop: t.spacing.sm },

  page: { justifyContent: 'center', overflow: 'hidden' },
  pageTop: { justifyContent: 'flex-start', paddingTop: t.spacing.lg },
  copy: { width: '100%', gap: t.spacing.md },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  eyebrowRule: { width: t.spacing.xl, height: 2, backgroundColor: t.colors.primary },
  eyebrowText: { letterSpacing: 1.4, textTransform: 'uppercase' },
  title: { marginTop: t.spacing.md, maxWidth: 480 },
  body: { maxWidth: 420 },
  points: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm, marginTop: t.spacing.xl },
  pointChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
  },
}));
