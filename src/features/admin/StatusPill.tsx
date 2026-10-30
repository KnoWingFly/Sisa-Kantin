import { View } from 'react-native';

import { AppText } from '@/components';
import { makeStyles } from '@/theme';

type StatusPillProps = {
  label: string;
  tone: 'success' | 'neutral' | 'danger' | 'primary';
  /** No leading dot (count chips). */
  plain?: boolean;
};

/** Small pill with a status dot (Aktif, Nonaktif) or plain text (Kosong, 12 porsi siap). */
export function StatusPill({ label, tone, plain = false }: StatusPillProps) {
  const styles = useStyles();
  const color =
    tone === 'success'
      ? 'success'
      : tone === 'danger'
        ? 'dangerText'
        : tone === 'primary'
          ? 'primaryText'
          : 'textMuted';
  return (
    <View style={[styles.pill, styles[tone]]}>
      {plain ? null : <View style={[styles.dot, styles[`dot_${tone}`]]} />}
      <AppText variant="captionXs" color={color}>
        {label}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: t.spacing.xs + t.spacing.xs / 2,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.pill,
  },
  success: { backgroundColor: t.colors.successSoft },
  neutral: { backgroundColor: t.colors.surfaceAlt },
  danger: { backgroundColor: t.colors.dangerSoft },
  primary: { backgroundColor: t.colors.primarySoft },
  dot: {
    width: t.spacing.sm - t.spacing.xs / 2,
    height: t.spacing.sm - t.spacing.xs / 2,
    borderRadius: t.radius.pill,
  },
  dot_success: { backgroundColor: t.colors.success },
  dot_neutral: { backgroundColor: t.colors.textMuted },
  dot_danger: { backgroundColor: t.colors.danger },
  dot_primary: { backgroundColor: t.colors.primaryBright },
}));
