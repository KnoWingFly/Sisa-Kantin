import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { makeStyles } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type StatAccent = 'primary' | 'success' | 'warning' | 'danger' | 'accent';
type StatTrend = 'up' | 'down' | 'neutral';

type StatTileProps = {
  label: string;
  value: string;
  icon?: IconName;
  caption?: string;
  /** Colorizes the icon bg and left accent stripe. Defaults to 'primary'. */
  accent?: StatAccent;
  /** Optional trend arrow shown next to label. */
  trend?: StatTrend;
  testID?: string;
};

const trendIcon: Record<StatTrend, IconName> = {
  up: 'trending-up',
  down: 'trending-down',
  neutral: 'minus',
};

/** A number as the hero: colored left stripe, icon, big value, label. */
export function StatTile({ label, value, icon, caption, accent = 'primary', trend, testID }: StatTileProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <View
      style={[styles.tile, styles[`stripe_${accent}`]]}
      accessible
      accessibilityLabel={t('common.labelValue', { label, value })}
      testID={testID}
    >
      {/* Colored left accent stripe */}
      <View style={[styles.stripeBar, styles[`stripeColor_${accent}`]]} />

      {icon ? (
        <View style={[styles.icon, styles[`iconBg_${accent}`]]}>
          <Icon name={icon} size="lg" color={accent === 'primary' ? 'primary' : accent === 'success' ? 'success' : accent === 'danger' ? 'danger' : 'urgency'} />
        </View>
      ) : null}

      <AppText
        variant="title1"
        style={styles.value}
        testID={testID ? `${testID}-value` : undefined}
      >
        {value}
      </AppText>

      <View style={styles.labelRow}>
        <AppText variant="caption" color="textMuted" style={styles.labelText}>
          {label}
        </AppText>
        {trend ? (
          <Icon
            name={trendIcon[trend]}
            size="sm"
            color={trend === 'up' ? 'success' : trend === 'down' ? 'danger' : 'textMuted'}
          />
        ) : null}
      </View>

      {caption ? (
        <AppText variant="caption" color="textMuted">
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  tile: {
    flexGrow: 1,
    flexBasis: t.layout.statTileMin,
    gap: t.spacing.xs,
    paddingVertical: t.spacing.lg,
    paddingRight: t.spacing.lg,
    paddingLeft: t.spacing.lgx,
    borderRadius: t.radius.xl,
    backgroundColor: t.colors.surface,
    position: 'relative',
    overflow: 'hidden',
    ...t.elevation,
  },
  // Left accent stripe
  stripeBar: {
    position: 'absolute',
    left: 0,
    top: t.spacing.lg,
    bottom: t.spacing.lg,
    width: 4,
    borderRadius: t.radius.pill,
  },
  stripeColor_primary: { backgroundColor: t.colors.primary },
  stripeColor_success: { backgroundColor: t.colors.success },
  stripeColor_warning: { backgroundColor: t.colors.urgency },
  stripeColor_danger: { backgroundColor: t.colors.danger },
  stripeColor_accent: { backgroundColor: t.colors.urgency },
  // Needed for TypeScript (stripe_ prefix is for tile border - unused but kept for naming clarity)
  stripe_primary: {},
  stripe_success: {},
  stripe_warning: {},
  stripe_danger: {},
  stripe_accent: {},
  // Icon container backgrounds per accent
  icon: {
    width: 44,
    height: 44,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: t.spacing.xs,
  },
  iconBg_primary: { backgroundColor: t.colors.primarySoft },
  iconBg_success: { backgroundColor: t.colors.successSoft },
  iconBg_warning: { backgroundColor: t.colors.urgencySoft },
  iconBg_danger: { backgroundColor: t.colors.dangerSoft },
  iconBg_accent: { backgroundColor: t.colors.urgencySoft },
  value: { fontVariant: ['tabular-nums'] },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  labelText: { flex: 1 },
}));
