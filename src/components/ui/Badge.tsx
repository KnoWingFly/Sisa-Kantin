import { View } from 'react-native';

import { makeStyles, type ColorTokens } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type BadgeTone = 'discount' | 'success' | 'danger' | 'warning' | 'info' | 'neutral';

type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  icon?: IconName;
  /** Solid fill (e.g. the discount badge on a photo). */
  solid?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

const softTone: Record<BadgeTone, [bg: keyof ColorTokens, fg: keyof ColorTokens]> = {
  discount: ['accentSoft', 'accent'],
  success: ['successSoft', 'success'],
  danger: ['dangerSoft', 'danger'],
  warning: ['warningSoft', 'warning'],
  info: ['primarySoft', 'primary'],
  neutral: ['surfaceAlt', 'textMuted'],
};

const solidTone: Record<BadgeTone, [bg: keyof ColorTokens, fg: keyof ColorTokens]> = {
  discount: ['accent', 'onAccent'],
  success: ['success', 'surface'],
  danger: ['danger', 'surface'],
  warning: ['warning', 'surface'],
  info: ['primary', 'onPrimary'],
  neutral: ['surface', 'text'],
};

/** Small status or discount label. Status always has text (and usually an icon), never color alone. */
export function Badge({
  label,
  tone = 'neutral',
  icon,
  solid = false,
  accessibilityLabel,
  testID,
}: BadgeProps) {
  const styles = useStyles();
  const [bg, fg] = (solid ? solidTone : softTone)[tone];
  return (
    <View
      style={[styles.badge, fills(styles)[bg]]}
      accessible
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
    >
      {icon ? <Icon name={icon} size="xs" color={fg} /> : null}
      <AppText variant="micro" color={fg} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

function fills(styles: ReturnType<typeof useStyles>): Partial<Record<keyof ColorTokens, object>> {
  return styles;
}

const useStyles = makeStyles((t) => ({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: t.spacing.xs,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.pill,
  },
  accentSoft: { backgroundColor: t.colors.accentSoft },
  successSoft: { backgroundColor: t.colors.successSoft },
  dangerSoft: { backgroundColor: t.colors.dangerSoft },
  warningSoft: { backgroundColor: t.colors.warningSoft },
  primarySoft: { backgroundColor: t.colors.primarySoft },
  surfaceAlt: { backgroundColor: t.colors.surfaceAlt },
  accent: { backgroundColor: t.colors.accent },
  success: { backgroundColor: t.colors.success },
  danger: { backgroundColor: t.colors.danger },
  warning: { backgroundColor: t.colors.warning },
  primary: { backgroundColor: t.colors.primary },
  surface: { backgroundColor: t.colors.surface },
}));
