import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, Card, Icon } from '@/components';
import { makeStyles } from '@/theme';

type ImpactEmptyProps = {
  onBrowse: () => void;
  onOrders: () => void;
};

/**
 * Empty garden: one honest explanation and three real steps. No fake progress, no locked charts;
 * the two actions are the same blue and ghost actions used everywhere else.
 */
export function ImpactEmpty({ onBrowse, onOrders }: ImpactEmptyProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const steps = [
    { title: t('impact.emptyStep1Title'), body: t('impact.emptyStep1Body') },
    { title: t('impact.emptyStep2Title'), body: t('impact.emptyStep2Body') },
    { title: t('impact.emptyStep3Title'), body: t('impact.emptyStep3Body') },
  ];

  return (
    <Card style={styles.card} testID="impact-empty">
      <View style={styles.art} aria-hidden>
        <Icon name="leaf" size="xl" color="success" />
      </View>
      <AppText variant="titleLg" align="center" role="heading" aria-level={2}>
        {t('impact.emptyTitle')}
      </AppText>
      <AppText variant="body" color="textMuted" align="center" style={styles.copy}>
        {t('impact.emptyMessage')}
      </AppText>

      <View style={styles.steps}>
        {steps.map((step, index) => (
          <View key={step.title} style={styles.step}>
            <View style={styles.stepNumber}>
              <AppText variant="captionXs" color="success">
                {index + 1}
              </AppText>
            </View>
            <AppText variant="body" color="textMuted" style={styles.stepCopy}>
              <AppText variant="bodyStrong" color="text">
                {step.title}
              </AppText>{' '}
              {step.body}
            </AppText>
          </View>
        ))}
      </View>

      <View style={styles.actions}>
        <Button
          label={t('impact.emptyBrowse')}
          onPress={onBrowse}
          icon="arrow-right"
          iconEnd
          block
        />
        <Button
          label={t('impact.emptyOrders')}
          onPress={onOrders}
          variant="ghost"
          icon="ticket"
          block
        />
      </View>
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.xxl,
  },
  art: {
    width: t.spacing.huge * 2,
    height: t.spacing.huge * 2,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.successSoft,
  },
  copy: { maxWidth: t.layout.columnWidth },
  steps: {
    width: '100%',
    gap: t.spacing.md,
    marginTop: t.spacing.sm,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.sm,
  },
  stepNumber: {
    width: t.spacing.xl,
    height: t.spacing.xl,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.successSoft,
  },
  stepCopy: { flex: 1, minWidth: 0 },
  actions: { width: '100%', gap: t.spacing.sm, marginTop: t.spacing.xs },
}));
