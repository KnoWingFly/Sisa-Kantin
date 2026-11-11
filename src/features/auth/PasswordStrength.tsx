import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AppText, easeOut, useMotionEnabled } from '@/components';
import { makeStyles, useTheme, type ColorTokens } from '@/theme';

const MAX_SCORE = 4;

/** Equal thirds of the rail: the bead's stops for fair, good and strong. */
const TICKS = ['25%', '50%', '75%'] as const;

type StrengthKey = 'weak' | 'fair' | 'good' | 'strong';

type StrengthLevel = {
  key: StrengthKey;
  tone: keyof ColorTokens;
};

/** 1 when there is anything to judge, then length and character variety add up to 4. */
export function passwordScore(password: string): number {
  if (password.length === 0) return 0;
  const kinds =
    (/[a-z]/.test(password) ? 1 : 0) +
    (/[A-Z]/.test(password) ? 1 : 0) +
    (/\d/.test(password) ? 1 : 0) +
    (/[^A-Za-z0-9]/.test(password) ? 1 : 0);
  const score =
    (password.length >= 8 ? 1 : 0) +
    (password.length >= 12 ? 1 : 0) +
    (kinds >= 2 ? 1 : 0) +
    (kinds >= 3 ? 1 : 0);
  return Math.min(MAX_SCORE, Math.max(1, score));
}

const WEAK: StrengthLevel = { key: 'weak', tone: 'danger' };
const FAIR: StrengthLevel = { key: 'fair', tone: 'urgency' };
const GOOD: StrengthLevel = { key: 'good', tone: 'primaryBright' };
const STRONG: StrengthLevel = { key: 'strong', tone: 'success' };

function levelFor(score: number): StrengthLevel {
  if (score >= 4) return STRONG;
  if (score === 3) return GOOD;
  if (score === 2) return FAIR;
  return WEAK;
}

/**
 * Password strength: a full-width rail with three scale ticks and one bead that travels to the
 * score. The level word sits at the right of the "Kekuatan" label. The fill and bead share one
 * 320ms ease-out move; the word fades up when the level changes. With reduced motion both settle
 * instantly. Score is presentational only; submission rules live in the auth schema.
 */
export function PasswordStrength({ password }: { password: string }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const score = passwordScore(password);
  const level = levelFor(score);
  const label = t(`auth.strength.${level.key}`);
  const tone = theme.colors[level.tone];

  const [railWidth, setRailWidth] = useState(0);
  const progress = useSharedValue(0);
  const word = useSharedValue(1);
  const previousScore = useRef(score);

  useEffect(() => {
    const next = score / MAX_SCORE;
    if (!motionEnabled) {
      progress.set(next);
      word.set(1);
      return;
    }
    progress.set(withTiming(next, { duration: theme.motion.slow, easing: easeOut }));
    if (previousScore.current === score) return;
    previousScore.current = score;
    word.set(0);
    word.set(withTiming(1, { duration: theme.motion.base, easing: easeOut }));
  }, [motionEnabled, progress, score, theme.motion.base, theme.motion.slow, word]);

  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: progress.get() }],
  }));
  const beadStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (railWidth - theme.layout.strengthRail.head) * progress.get() }],
  }));
  const wordStyle = useAnimatedStyle(() => ({
    opacity: word.get(),
    transform: [{ translateY: (1 - word.get()) * theme.motion.strengthWordRise }],
  }));

  if (score === 0) return null;

  return (
    <View
      accessibilityLabel={`${t('auth.strength.label')}: ${label}`}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      accessibilityValue={{ max: MAX_SCORE, min: 0, now: score, text: label }}
      accessible
      aria-valuemax={MAX_SCORE}
      aria-valuemin={0}
      aria-valuenow={score}
      aria-valuetext={label}
      style={styles.wrap}
      testID="password-strength"
    >
      <View style={styles.topRow}>
        <AppText color="textMuted" variant="labelSm">
          {t('auth.strength.label')}
        </AppText>
        <Animated.View style={wordStyle}>
          <AppText color={level.tone} variant="labelMd">
            {label}
          </AppText>
        </Animated.View>
      </View>

      <View onLayout={(event) => setRailWidth(event.nativeEvent.layout.width)} style={styles.rail}>
        <View style={styles.track} />
        <Animated.View style={[styles.fill, { backgroundColor: tone }, fillStyle]} />
        <View pointerEvents="none" style={styles.ticks}>
          {TICKS.map((left) => (
            <View key={left} style={[styles.tick, { left }]} />
          ))}
        </View>
        <Animated.View
          pointerEvents="none"
          style={[styles.bead, beadStyle, railWidth === 0 ? styles.beadHidden : null]}
          testID="password-strength-bead"
        >
          <View style={[styles.halo, { backgroundColor: tone }]} />
          <View style={[styles.head, { borderColor: tone }]} />
        </Animated.View>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { width: '100%' },
  topRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
    marginBottom: t.spacing.sm,
  },
  rail: {
    height: t.layout.strengthRail.height,
    justifyContent: 'center',
  },
  track: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: t.layout.strengthRail.track,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
  },
  fill: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: t.layout.strengthRail.track,
    borderRadius: t.radius.pill,
    transformOrigin: 'left center',
  },
  ticks: {
    ...StyleSheet.absoluteFill,
    opacity: 0.5,
  },
  tick: {
    position: 'absolute',
    top: 0,
    width: t.layout.strengthRail.tickWidth,
    height: t.layout.strengthRail.tickHeight,
    borderRadius: 2,
    backgroundColor: t.colors.borderInput,
    marginLeft: -t.layout.strengthRail.tickWidth / 2,
  },
  bead: {
    position: 'absolute',
    top: (t.layout.strengthRail.height - t.layout.strengthRail.head) / 2,
    left: 0,
    width: t.layout.strengthRail.head,
    height: t.layout.strengthRail.head,
  },
  beadHidden: { opacity: 0 },
  halo: {
    position: 'absolute',
    top: -(t.layout.strengthRail.halo - t.layout.strengthRail.head) / 2,
    left: -(t.layout.strengthRail.halo - t.layout.strengthRail.head) / 2,
    width: t.layout.strengthRail.halo,
    height: t.layout.strengthRail.halo,
    borderRadius: t.radius.pill,
    opacity: 0.13,
  },
  head: {
    width: t.layout.strengthRail.head,
    height: t.layout.strengthRail.head,
    borderRadius: t.radius.pill,
    borderWidth: t.layout.strengthRail.headBorder,
    backgroundColor: t.colors.surface,
  },
}));
