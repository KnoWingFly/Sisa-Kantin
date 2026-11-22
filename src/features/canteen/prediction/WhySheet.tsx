import type { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Badge, BottomSheet } from '@/components';
import { formatDate, formatPortions, formatWeekday } from '@/lib/format';
import { makeStyles } from '@/theme';

import type { RecentLog } from '../api';
import { methodCopyKey, type Prediction } from './summary';

export type WhyItem = {
  name: string;
  prediction: Prediction;
  history: RecentLog[];
  /** Tomorrow in Asia/Jakarta, for the weekday in the method sentence. */
  targetDate: string;
};

type WhySheetProps = {
  visible: boolean;
  onClose: () => void;
  /** The item to explain; null shows the general "how to read this" sheet. */
  item: WhyItem | null;
};

/** On-demand explanation: plain words first, the statistical method last. */
export function WhySheet({ visible, onClose, item }: WhySheetProps) {
  const { t } = useTranslation();
  const title = item
    ? t('predictions.whySheetTitleItem', { name: item.name })
    : t('predictions.whySheetTitleGeneral');
  return (
    <BottomSheet visible={visible} title={title} onClose={onClose} testID="prediction-why">
      {item ? <ItemBody item={item} /> : <GeneralBody />}
    </BottomSheet>
  );
}

function ItemBody({ item }: { item: WhyItem }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const p = item.prediction;
  const methodKey = methodCopyKey(p.method);
  const weekday = formatWeekday(item.targetDate, i18n.language);
  const mae =
    typeof p.backtestMae === 'number'
      ? Math.round(p.backtestMae) === 0
        ? t('predictions.maeLessThanOne')
        : t('predictions.maeAbout', { mae: formatPortions(p.backtestMae) })
      : null;
  const low = p.predictedLow !== null && p.predictedLow !== undefined ? Math.round(p.predictedLow) : null;
  const high =
    p.predictedHigh !== null && p.predictedHigh !== undefined ? Math.round(p.predictedHigh) : null;

  return (
    <>
      <Section title={t('predictions.whyMethodTitle')}>
        {methodKey ? (
          <AppText variant="body">{t(methodKey, { weekday })}</AppText>
        ) : null}
        <AppText variant="labelSm" color="textMuted">
          {t('predictions.whyMethodSample', { count: p.sampleCount })}
        </AppText>
        {p.usedFallback ? (
          <AppText variant="labelSm" color="textMuted">
            {t('predictions.method.fallback')}
          </AppText>
        ) : null}
      </Section>

      <Section title={t('predictions.whyAccuracyTitle')}>
        <AppText variant="body">
          {mae ? t('predictions.whyAccuracy', { mae }) : t('predictions.whyAccuracyUnknown')}
        </AppText>
      </Section>

      <Section title={t('predictions.whyRangeTitle')}>
        <AppText variant="body">
          {low !== null && high !== null
            ? t('predictions.whyRange', { low, high })
            : t('predictions.whyRangeUnknown')}
        </AppText>
      </Section>

      <Section title={t('predictions.whyLogsTitle')}>
        {item.history.length === 0 ? (
          <AppText variant="labelSm" color="textMuted">
            {t('predictions.whyLogsEmpty')}
          </AppText>
        ) : (
          item.history.map((log) => (
            <AppText key={log.log_date} variant="labelSm" color="textMuted" style={styles.tabular}>
              {t('predictions.whyLogRow', {
                date: formatDate(log.log_date, i18n.language),
                produced: formatPortions(log.produced),
                sold: formatPortions(log.sold),
                leftover: formatPortions(log.leftover),
              })}
            </AppText>
          ))
        )}
      </Section>

      {p.inputsSimulated ? (
        <View style={styles.simulated}>
          <Badge label={t('predictions.simulated')} tone="neutral" icon="flask-conical" />
          <AppText variant="labelSm" color="textMuted" style={styles.flex}>
            {t('predictions.whySimulated')}
          </AppText>
        </View>
      ) : null}
    </>
  );
}

function GeneralBody() {
  const { t } = useTranslation();
  return (
    <>
      <Section title={t('predictions.whyTermsTitle')}>
        <AppText variant="body">{t('predictions.whyTermLeftover')}</AppText>
        <AppText variant="body">{t('predictions.whyTermCook')}</AppText>
        <AppText variant="body">{t('predictions.whyTermDiscount')}</AppText>
      </Section>
      <Section title={t('predictions.whyMethodTitle')}>
        <AppText variant="body">{t('predictions.whyMethodGeneral')}</AppText>
        <AppText variant="labelSm" color="textMuted">
          {t('predictions.whySimulated')}
        </AppText>
      </Section>
    </>
  );
}

function Section({ title, children }: PropsWithChildren<{ title: string }>) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <AppText variant="labelMd" color="textMuted">
        {title}
      </AppText>
      {children}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  section: { gap: t.spacing.xs, paddingBottom: t.spacing.md },
  simulated: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.sm,
    paddingTop: t.spacing.sm,
  },
  flex: { flex: 1, minWidth: 0 },
  tabular: { fontVariant: ['tabular-nums'] },
}));
