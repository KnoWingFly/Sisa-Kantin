import { View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { AppText, PressableScale } from '@/components';
import { makeStyles } from '@/theme';

type StepRailProps = {
  index: number;
  labels: readonly string[];
  /** Accessible name for one segment ("Buka langkah 2"). */
  segmentLabel: (index: number) => string;
  onSelect: (index: number) => void;
  scrollX: SharedValue<number>;
  pageWidth: number;
  /** `full` shows the step names under the bars (tablet/desktop). */
  variant: 'compact' | 'full';
  /** Screen-reader name for the whole rail. */
  pageLabel: string;
  testIDPrefix?: string;
};

/**
 * The step progress: one continuous bar split into equal segments. The fill follows the swipe
 * through `scrollX`, so dragging the pager visibly advances it. Each segment is a 44pt tap target
 * that jumps straight to its step, and the whole rail is a tablist for assistive tech.
 */
export function StepRail({
  index,
  labels,
  segmentLabel,
  onSelect,
  scrollX,
  pageWidth,
  variant,
  pageLabel,
  testIDPrefix = 'onboarding-dot',
}: StepRailProps) {
  const styles = useStyles();

  return (
    <View style={styles.root}>
      {variant === 'compact' ? (
        <View style={styles.meta}>
          <AppText color="primaryText" numberOfLines={1} variant="labelMd">
            {labels[index] ?? ''}
          </AppText>
          <AppText color="textMuted" style={styles.counter} variant="labelSm">
            {`${pad(index + 1)} / ${pad(labels.length)}`}
          </AppText>
        </View>
      ) : null}

      <View accessibilityLabel={pageLabel} accessibilityRole="tablist" style={styles.track}>
        {labels.map((label, stepIndex) => (
          <RailSegment
            active={stepIndex === index}
            accessibilityLabel={segmentLabel(stepIndex)}
            count={labels.length}
            index={stepIndex}
            key={label}
            onPress={() => onSelect(stepIndex)}
            pageWidth={pageWidth}
            scrollX={scrollX}
            testID={`${testIDPrefix}-${stepIndex + 1}`}
          />
        ))}
      </View>

      {variant === 'full' ? (
        <View style={styles.names}>
          {labels.map((label, stepIndex) => (
            <AppText
              color={stepIndex === index ? 'primaryText' : 'textMuted'}
              key={label}
              numberOfLines={1}
              style={styles.name}
              variant="labelSm"
            >
              {label}
            </AppText>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function RailSegment({
  active,
  accessibilityLabel,
  count,
  index,
  onPress,
  pageWidth,
  scrollX,
  testID,
}: {
  active: boolean;
  accessibilityLabel: string;
  count: number;
  index: number;
  onPress: () => void;
  pageWidth: number;
  scrollX: SharedValue<number>;
  testID: string;
}) {
  const styles = useStyles();
  const fillStyle = useAnimatedStyle(() => {
    const position = pageWidth > 0 ? scrollX.get() / pageWidth : 0;
    const progress = Math.max(0, Math.min(1, (position + 1) / count));
    const start = index / count;
    const end = (index + 1) / count;
    const fill = Math.max(0, Math.min(1, (progress - start) / (end - start)));
    return { transform: [{ scaleX: fill }] };
  });

  return (
    <PressableScale
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      containerStyle={styles.hit}
      onPress={onPress}
      style={styles.press}
      testID={testID}
    >
      <View style={styles.bar}>
        <Animated.View style={[styles.barFill, fillStyle]} />
      </View>
    </PressableScale>
  );
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.sm, flex: 1 },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.md,
  },
  counter: { fontVariant: ['tabular-nums'] },
  track: { flexDirection: 'row', gap: t.layout.onboardingRailGap },
  hit: { flex: 1, height: t.layout.minTouchTarget, justifyContent: 'center' },
  press: { width: '100%', justifyContent: 'center' },
  bar: {
    width: '100%',
    height: t.layout.onboardingRailHeight,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    height: '100%',
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primary,
    transformOrigin: 'left center',
  },
  names: { flexDirection: 'row', gap: t.layout.onboardingRailGap },
  name: { flex: 1 },
}));
