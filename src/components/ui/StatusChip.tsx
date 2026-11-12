import { View } from 'react-native';

import { makeStyles, type ColorTokens } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type StatusTone = 'success' | 'urgency' | 'neutral' | 'danger' | 'primary';

type StatusChipProps = {
  label: string;
  tone?: StatusTone;
  icon?: IconName;
  accessibilityLabel?: string;
  testID?: string;
};

const colors: Record<
  StatusTone,
  { bg: keyof ColorTokens; fg: keyof ColorTokens; border: keyof ColorTokens | null }
> = {
  success: { bg: 'successSoft', fg: 'success', border: 'successBorder' },
  urgency: { bg: 'urgencySoft', fg: 'urgency', border: 'urgencyBorder' },
  neutral: { bg: 'surfaceAlt', fg: 'textMuted', border: null },
  danger: { bg: 'dangerSoft', fg: 'dangerText', border: null },
  primary: { bg: 'primarySoft', fg: 'primaryText', border: null },
};

/** Pill status tag. Always text (plus an optional icon): color is never the only signal. */
export function StatusChip({
  label,
  tone = 'neutral',
  icon,
  accessibilityLabel,
  testID,
}: StatusChipProps) {
  const styles = useStyles();
  const c = colors[tone];
  return (
    <View
      style={[styles.chip, bg(styles)[c.bg], c.border ? border(styles)[c.border] : null]}
      accessible
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
    >
      {icon ? <Icon name={icon} size="xs" color={c.fg} /> : null}
      <AppText variant="labelSm" color={c.fg} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

function bg(styles: ReturnType<typeof useStyles>): Partial<Record<keyof ColorTokens, object>> {
  return styles;
}
function border(styles: ReturnType<typeof useStyles>): Partial<Record<keyof ColorTokens, object>> {
  return {
    successBorder: styles.bSuccess,
    urgencyBorder: styles.bUrgency,
  };
}

const useStyles = makeStyles((t) => ({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: t.spacing.xs,
    paddingHorizontal: t.spacing.md - t.spacing.xs / 2,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.pill,
  },
  successSoft: { backgroundColor: t.colors.successSoft },
  urgencySoft: { backgroundColor: t.colors.urgencySoft },
  surfaceAlt: { backgroundColor: t.colors.surfaceAlt },
  dangerSoft: { backgroundColor: t.colors.dangerSoft },
  primarySoft: { backgroundColor: t.colors.primarySoft },
  bSuccess: { borderWidth: t.layout.hairline, borderColor: t.colors.successBorder },
  bUrgency: { borderWidth: t.layout.hairline, borderColor: t.colors.urgencyBorder },
}));
