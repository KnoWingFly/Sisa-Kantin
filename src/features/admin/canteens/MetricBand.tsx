import { useWindowDimensions, View } from 'react-native';

import { AppText, CountUp } from '@/components';
import { makeStyles, useTheme, type ColorTokens } from '@/theme';

export type MetricItem = {
  key: string;
  label: string;
  value: number;
  /** Formats the animated number (formatCount, formatRupiah). */
  format: (value: number) => string;
  unit?: string;
  /** Permanent definition printed on the surface, never a hidden tooltip. */
  caption: string;
  tone?: Extract<keyof ColorTokens, 'text' | 'success' | 'primaryText'>;
};

/**
 * One ruled band of figures with their definitions on the surface (same language as the admin
 * dashboard). A vertical row on desktop; on narrow screens the cells wrap two-up and are separated
 * by a hairline instead of becoming cards.
 */
export function MetricBand({ items }: { items: readonly MetricItem[] }) {
  const styles = useStyles();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= theme.layout.wideBreakpoint;

  return (
    <View style={[styles.band, wide ? styles.bandWide : styles.bandWrap]}>
      {items.map((item, index) => (
        <View
          key={item.key}
          style={[
            styles.cell,
            wide ? styles.cellWide : styles.cellStacked,
            wide && index > 0 ? styles.cellWideDivider : null,
          ]}
        >
          <AppText variant="labelMd" color="textMuted">
            {item.label}
          </AppText>
          <View style={styles.valueRow}>
            <CountUp
              value={item.value}
              format={item.format}
              variant="metricLg"
              color={item.tone ?? 'text'}
            />
            {item.unit ? (
              <AppText variant="labelMd" color="textMuted">
                {item.unit}
              </AppText>
            ) : null}
          </View>
          <AppText variant="labelSm" color="textMuted">
            {item.caption}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  band: { width: '100%' },
  bandWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderTopWidth: t.layout.hairline,
    borderBottomWidth: t.layout.hairline,
    borderColor: t.colors.border,
  },
  bandWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: t.spacing.xl,
    rowGap: t.spacing.xl,
  },
  cell: { gap: t.spacing.sm, minWidth: 0 },
  cellStacked: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: t.layout.statTileMin,
    paddingTop: t.spacing.lg,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
  },
  cellWide: {
    flex: 1,
    paddingVertical: t.spacing.lg,
    paddingRight: t.spacing.xl,
  },
  cellWideDivider: {
    paddingLeft: t.spacing.xl,
    borderLeftWidth: t.layout.hairline,
    borderLeftColor: t.colors.border,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: t.spacing.sm,
    flexWrap: 'wrap',
  },
}));
