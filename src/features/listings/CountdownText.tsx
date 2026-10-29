import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { useNow } from '@/hooks/useNow';
import { countdown } from '@/lib/format';
import { makeStyles } from '@/theme';

/** Live "time left" label; turns red in the last 15 minutes. */
export function CountdownText({ deadline }: { deadline: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const now = useNow(1000);
  const left = countdown(deadline, now);

  let label: string;
  if (left.expired) {
    label = t('listings.countdownExpired');
  } else if (left.hours > 0) {
    label = t('listings.countdownHours', { hours: left.hours, minutes: left.minutes });
  } else if (left.minutes > 0) {
    label = t('listings.countdownMinutes', { minutes: left.minutes, seconds: left.seconds });
  } else {
    label = t('listings.countdownSeconds', { seconds: left.seconds });
  }

  const urgent = left.totalSeconds < 15 * 60;
  return (
    <Text style={[styles.text, urgent && styles.urgent]} accessibilityLiveRegion="none">
      {label}
    </Text>
  );
}

const useStyles = makeStyles((t) => ({
  text: { ...t.type.label, color: t.colors.accent },
  urgent: { color: t.colors.danger },
}));
