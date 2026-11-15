import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, BottomSheet, Button, Stepper } from '@/components';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

type GoalSheetProps = {
  visible: boolean;
  goal: number;
  value: number;
  saving: boolean;
  error: unknown;
  onChange: (portions: number) => void;
  onClose: () => void;
  onSave: (portions: number) => void;
};

export const GOAL_MIN = 3;
export const GOAL_MAX = 21;

/** Small sheet with one decision: how many portions this garden should grow each week. */
export function GoalSheet({
  visible,
  goal,
  value,
  saving,
  error,
  onChange,
  onClose,
  onSave,
}: GoalSheetProps) {
  const styles = useStyles();
  const { t } = useTranslation();

  return (
    <BottomSheet
      visible={visible}
      title={t('impact.goalSheetTitle')}
      onClose={onClose}
      testID="impact-goal-sheet"
      footer={
        <Button
          label={t('impact.goalSave')}
          onPress={() => onSave(value)}
          loading={saving}
          disabled={saving || value === goal}
          block
        />
      }
    >
      <View style={styles.body}>
        <AppText variant="body" color="textMuted">
          {t('impact.goalSheetHelp')}
        </AppText>
        <Stepper
          label={t('impact.goalLabel')}
          value={value}
          onChange={onChange}
          min={GOAL_MIN}
          max={GOAL_MAX}
          valueLabel={t('impact.portionsBig', { count: value })}
          large={{ unit: t('impact.portionsUnit') }}
          testID="impact-goal-stepper"
        />
        <AppText variant="labelSm" color="textMuted">
          {t('impact.goalRange', { min: GOAL_MIN, max: GOAL_MAX })}
        </AppText>
        {error ? (
          <AppText
            variant="labelMd"
            color="dangerText"
            role="alert"
            accessibilityLiveRegion="polite"
          >
            {rpcErrorText(t, error)}
          </AppText>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const useStyles = makeStyles((t) => ({
  body: { gap: t.spacing.xl, paddingBottom: t.spacing.sm },
}));
