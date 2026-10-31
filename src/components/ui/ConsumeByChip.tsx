import { useTranslation } from 'react-i18next';

import { formatTime } from '@/lib/format';

import { StatusChip } from './StatusChip';

type ConsumeByChipProps = {
  /** ISO consume_by time (listings.consume_by). */
  iso: string;
  testID?: string;
};

/**
 * "Habiskan sebelum 16.30": the canteen's own eat-by time, in the urgency style used for time
 * limits (DESIGN.md "Follow-up 2"). Neutral wording: it is never a safety claim by the app.
 */
export function ConsumeByChip({ iso, testID }: ConsumeByChipProps) {
  const { t, i18n } = useTranslation();
  const time = formatTime(iso, i18n.language);
  return (
    <StatusChip
      label={t('listings.consumeBy', { time })}
      accessibilityLabel={t('listings.consumeByA11y', { time })}
      tone="urgency"
      icon="utensils-crossed"
      testID={testID}
    />
  );
}
