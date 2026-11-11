import { View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components';
import { makeStyles, useTheme, type ColorTokens } from '@/theme';

export type AuthAlertTone = 'danger' | 'success' | 'notice';

type AuthAlertProps = {
  tone: AuthAlertTone;
  /** Already-translated message from the existing error map. */
  message: string;
  testID?: string;
};

const toneIcon: Record<AuthAlertTone, IconName> = {
  danger: 'circle-alert',
  success: 'circle-check',
  notice: 'info',
};
const toneBackground: Record<AuthAlertTone, keyof ColorTokens> = {
  danger: 'dangerSoft',
  success: 'successSoft',
  notice: 'urgencySoft',
};
const toneText: Record<AuthAlertTone, keyof ColorTokens> = {
  danger: 'dangerText',
  success: 'text',
  notice: 'text',
};
const toneAccent: Record<AuthAlertTone, keyof ColorTokens> = {
  danger: 'danger',
  success: 'success',
  notice: 'urgency',
};

/**
 * One inline banner for a form-level message (wrong credentials, offline, confirmation sent).
 * The text comes from the existing mapping; only its presentation is new.
 */
export function AuthAlert({ tone, message, testID }: AuthAlertProps) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      role={tone === 'danger' ? 'alert' : undefined}
      style={[styles.banner, { backgroundColor: theme.colors[toneBackground[tone]] }]}
      testID={testID}
    >
      <Icon color={toneAccent[tone]} name={toneIcon[tone]} size="md" />
      <AppText color={toneText[tone]} style={styles.text} variant="labelMd">
        {message}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
  },
  text: { flex: 1, minWidth: 0 },
}));
