import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useNow } from '@/hooks/useNow';
import { countdown, formatTime } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { countdownUrgency } from './CountdownPill';
import { PopOnChange } from './PopOnChange';
import { StatusChip } from './StatusChip';

type DeadlineCountdownProps = {
  /** ISO pickup deadline. */
  deadline: string;
  /** Preformatted deadline line (includes the date when it is not today). */
  pickupLabel?: string;
  testID?: string;
};

/**
 * The rescue board's countdown: an urgency chip, one large number in its largest live unit and
 * the pickup time. It ticks every second and pops once when it crosses into a new urgency tier
 * (never with reduced motion). Screen readers get the full "X jam Y menit lagi" sentence.
 */
export function DeadlineCountdown({ deadline, pickupLabel, testID }: DeadlineCountdownProps) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const now = useNow(1000);
  const left = countdown(deadline, now);
  const urgency = countdownUrgency(left);
  const time = formatTime(deadline, i18n.language);
  const spoken = left.expired
    ? t('listings.countdownExpired')
    : left.hours > 0
      ? t('listings.countdownHours', { hours: left.hours, minutes: left.minutes })
      : left.minutes > 0
        ? t('listings.countdownMinutes', { minutes: left.minutes, seconds: left.seconds })
        : t('listings.countdownSeconds', { seconds: left.seconds });
  const unit =
    left.hours > 0
      ? { value: left.hours, label: t('listings.countdownUnitHours') }
      : left.minutes > 0
        ? { value: left.minutes, label: t('listings.countdownUnitMinutes') }
        : { value: left.seconds, label: t('listings.countdownUnitSeconds') };
  const urgent = urgency === 'urgent';

  return (
    <View style={styles.box} testID={testID}>
      <StatusChip
        label={
          left.expired
            ? t('listings.deadlinePassed')
            : urgent
              ? t('listings.countdownEndingSoon')
              : t('listings.countdownStillAvailable')
        }
        tone={left.expired ? 'danger' : urgent ? 'urgency' : 'neutral'}
        icon={left.expired ? 'clock-alert' : 'timer'}
      />
      {left.expired ? (
        <AppText variant="bodyMedium" color="textMuted">
          {t('listings.countdownExpired')}
        </AppText>
      ) : (
        <PopOnChange trigger={urgency} from={theme.motion.countdownPopScale}>
          <View style={styles.big} accessible accessibilityLabel={spoken}>
            <AppText variant="metricXl" color={urgent ? 'urgency' : 'text'} style={styles.tabular}>
              {unit.value}
            </AppText>
            <AppText variant="labelMd" color={urgent ? 'urgency' : 'textMuted'}>
              {unit.label}
            </AppText>
          </View>
        </PopOnChange>
      )}
      <AppText variant="labelSm" color="textMuted">
        {pickupLabel ?? t('listings.countdownPickupBefore', { time })}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  box: { flex: 1, minWidth: 0, gap: t.spacing.xs },
  big: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.xs },
  tabular: { fontVariant: ['tabular-nums'] },
}));
