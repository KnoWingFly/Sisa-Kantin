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
  discount: ['urgencySoft', 'urgency'],
  success: ['successSoft', 'success'],
  danger: ['dangerSoft', 'dangerText'],
  warning: ['urgencySoft', 'urgency'],
  info: ['primarySoft', 'primaryText'],
  neutral: ['surfaceAlt', 'textMuted'],
};

const solidTone: Record<BadgeTone, [bg: keyof ColorTokens, fg: keyof ColorTokens]> = {
  discount: ['urgency', 'onUrgency'],
  success: ['success', 'surface'],
  danger: ['dangerSolid', 'onDanger'],
  warning: ['urgency', 'onUrgency'],
  info: ['primary', 'onPrimary'],
  neutral: ['surface', 'text'],
};

/** Small label with a 6px radius, e.g. the "-40%" discount badge on a photo (DESIGN.md section 4). */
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
      <AppText variant="captionXs" color={fg} numberOfLines={1}>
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
    borderRadius: t.radius.badge,
  },
  urgencySoft: { backgroundColor: t.colors.urgencySoft },
  successSoft: { backgroundColor: t.colors.successSoft },
  dangerSoft: { backgroundColor: t.colors.dangerSoft },
  primarySoft: { backgroundColor: t.colors.primarySoft },
  surfaceAlt: { backgroundColor: t.colors.surfaceAlt },
  urgency: { backgroundColor: t.colors.urgency },
  success: { backgroundColor: t.colors.success },
  dangerSolid: { backgroundColor: t.colors.dangerSolid },
  primary: { backgroundColor: t.colors.primary },
  surface: { backgroundColor: t.colors.surface },
}));
