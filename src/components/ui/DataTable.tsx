import type { ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { FadeRise } from './FadeRise';
import { PressableScale } from './PressableScale';

export type DataColumn<T> = {
  key: string;
  header: string;
  /** Relative width (default 1). */
  flex?: number;
  align?: 'start' | 'end';
  render: (row: T) => ReactNode;
};

type DataTableProps<T> = {
  columns: readonly DataColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  /** Opens the row (also makes the whole row pressable). */
  onRowPress?: (row: T) => void;
  /** Screen-reader name of a pressable row. */
  rowLabel?: (row: T) => string;
  /** Dimmed rows (inactive items). */
  isDimmed?: (row: T) => boolean;
  /** Below 1024px each row is one stacked block; default: every column with its header above. */
  renderStacked?: (row: T) => ReactNode;
  /** Shown instead of the table when there are no rows (an EmptyState). */
  empty?: ReactNode;
  testID?: string;
};

/**
 * Admin table: a header row and flat rows at 1024px and up; single-level stacked rows below it
 * (DESIGN.md section 8). Rows are separated by spacing and a hairline, never nested cards.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowPress,
  rowLabel,
  isDimmed,
  renderStacked,
  empty,
  testID,
}: DataTableProps<T>) {
  const styles = useStyles();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= theme.layout.wideBreakpoint;
  if (rows.length === 0 && empty) return <>{empty}</>;
  return (
    <View style={styles.table} role="table" testID={testID}>
      {wide ? (
        <View style={styles.headerRow} role="row">
          {columns.map((c) => (
            <View
              key={c.key}
              style={[{ flex: c.flex ?? 1 }, c.align === 'end' ? styles.end : null]}
              role="columnheader"
            >
              <AppText variant="captionXs" color="textMuted" style={styles.upper}>
                {c.header}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
      {rows.map((row, index) => {
        const dimmed = isDimmed?.(row) ?? false;
        const cells = wide ? (
          <View style={styles.row}>
            {columns.map((c) => (
              <View
                key={c.key}
                style={[{ flex: c.flex ?? 1 }, styles.cell, c.align === 'end' ? styles.end : null]}
                role="cell"
              >
                {c.render(row)}
              </View>
            ))}
          </View>
        ) : renderStacked ? (
          renderStacked(row)
        ) : (
          <View style={styles.stacked}>
            {columns.map((c) => (
              <View key={c.key} style={styles.stackedLine}>
                <AppText variant="captionXs" color="textMuted">
                  {c.header}
                </AppText>
                {c.render(row)}
              </View>
            ))}
          </View>
        );
        // Entrance once per row (keyed by its id; first 6 rows only, see FadeRise).
        return (
          <FadeRise key={rowKey(row)} index={index}>
            {onRowPress ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={rowLabel?.(row)}
                onPress={() => onRowPress(row)}
                style={[
                  styles.item,
                  index % 2 === 0 ? styles.striped : null,
                  dimmed ? styles.dimmed : null,
                ]}
              >
                {cells}
              </PressableScale>
            ) : (
              <View
                style={[
                  styles.item,
                  index % 2 === 0 ? styles.striped : null,
                  dimmed ? styles.dimmed : null,
                ]}
                role="row"
              >
                {cells}
              </View>
            )}
          </FadeRise>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  table: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    padding: t.spacing.lg,
    gap: t.spacing.sm,
    ...t.elevation,
  },
  headerRow: {
    flexDirection: 'row',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.sm,
    paddingBottom: t.spacing.md,
  },
  upper: { textTransform: 'uppercase' },
  item: {
    minHeight: t.layout.tableRowMin,
    justifyContent: 'center',
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
    borderRadius: t.radius.lg,
  },
  striped: { backgroundColor: t.colors.primarySoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  cell: { minWidth: 0 },
  end: { alignItems: 'flex-end' },
  dimmed: { opacity: t.opacity.pressed },
  stacked: { gap: t.spacing.sm },
  stackedLine: { gap: t.spacing.xs / 2 },
}));
