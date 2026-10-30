import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useNow } from '@/hooks/useNow';
import { countdown, type Countdown } from '@/lib/format';
import { layout, makeStyles } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

export type CountdownUrgency = 'normal' | 'urgent' | 'expired';

/** Urgency for a countdown: urgency colors under 30 minutes (DESIGN.md sections 1 and 6). */
export function countdownUrgency(left: Countdown): CountdownUrgency {
  if (left.expired) return 'expired';
  return left.totalSeconds < layout.urgentMinutes * 60 ? 'urgent' : 'normal';
}

type CountdownPillProps = {
  deadline: string;
  /** Solid pill for use on top of a photo. */
  overlay?: boolean;
  testID?: string;
};

/** Live "time left" pill with a clock icon; urgency-colored under 30 minutes. */
export function CountdownPill({ deadline, overlay = false, testID }: CountdownPillProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const now = useNow(1000);
  const left = countdown(deadline, now);
  const urgency = countdownUrgency(left);

  let label: string;
  if (left.expired) label = t('listings.countdownExpired');
  else if (left.hours > 0)
    label = t('listings.countdownHours', { hours: left.hours, minutes: left.minutes });
  else if (left.minutes > 0)
    label = t('listings.countdownMinutes', { minutes: left.minutes, seconds: left.seconds });
  else label = t('listings.countdownSeconds', { seconds: left.seconds });

  const color = urgency === 'normal' ? (overlay ? 'onHero' : 'text') : urgency === 'urgent' ? 'urgency' : 'dangerText';
  return (
    <View
      style={[
        styles.pill,
        overlay ? styles.overlay : null,
        urgency === 'urgent' ? styles.urgent : null,
        urgency === 'expired' ? styles.expired : null,
      ]}
      accessibilityLiveRegion="none"
      testID={testID ?? 'countdown-pill'}
    >
      <Icon name="clock" size="xs" color={color} />
      <AppText variant="captionXs" color={color} style={styles.tabular} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: t.spacing.xs,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
  },
  overlay: { backgroundColor: t.colors.scrim },
  urgent: { backgroundColor: t.colors.urgencySoft },
  expired: { backgroundColor: t.colors.dangerSoft },
  tabular: { fontVariant: ['tabular-nums'] },
}));
