import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, SelectionFill } from '@/components';
import { makeStyles } from '@/theme';

type StepRailProps = {
  step: number;
  total: number;
  testID?: string;
};

/**
 * Four quiet segments instead of a wizard chrome: completed and current steps are filled, the
 * upcoming ones stay in the track. The fill fades in when the step advances (instant with reduced
 * motion) because SelectionFill only animates opacity.
 */
export function StepRail({ step, total, testID }: StepRailProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const label = t('createListing.stepProgress', { current: step, total });

  return (
    <View
      style={styles.wrap}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 1, max: total, now: step }}
      accessibilityLiveRegion="polite"
      testID={testID}
    >
      <View style={styles.head}>
        <AppText variant="labelMd" color="textMuted">
          {label}
        </AppText>
      </View>
      <View style={styles.rail} aria-hidden>
        {Array.from({ length: total }, (_, index) => (
          <View key={index} style={styles.segment}>
            <SelectionFill active={index < step} style={styles.fill} />
          </View>
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rail: { flexDirection: 'row', gap: t.layout.stepRailGap },
  segment: {
    flex: 1,
    height: t.layout.stepRailHeight,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: { backgroundColor: t.colors.primary },
}));
