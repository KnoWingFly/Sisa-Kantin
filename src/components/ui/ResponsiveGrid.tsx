import { Children, isValidElement, useState, type PropsWithChildren } from 'react';
import { View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';

import { makeStyles, useTheme, type Theme } from '@/theme';

type ResponsiveGridProps = PropsWithChildren<{
  /** Smallest comfortable width of one cell; the grid adds a column for every this many px. */
  minItemWidth: number;
  /** Most columns allowed (default 4). */
  maxColumns?: number;
  gap?: keyof Theme['spacing'];
  testID?: string;
}>;

/** Number of equal columns that fit `width` with `minItem` wide cells and `gap` between them. */
export function columnsFor(width: number, minItem: number, gap: number, maxColumns = 4): number {
  if (width <= 0) return 1;
  return Math.max(1, Math.min(maxColumns, Math.floor((width + gap) / (minItem + gap))));
}

/**
 * Lays children out in equal columns that follow the width it is given (one column on phones,
 * more on tablets and desktop). Cells keep their order row by row.
 */
export function ResponsiveGrid({
  minItemWidth,
  maxColumns = 4,
  gap = 'lg',
  children,
  testID,
}: ResponsiveGridProps) {
  const styles = useStyles();
  const theme = useTheme();
  const dims = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const width = measuredWidth > 0 ? measuredWidth : dims.width;
  const gapPx = theme.spacing[gap];
  const columns = columnsFor(width, minItemWidth, gapPx, maxColumns);
  const cellWidth = width > 0 ? Math.floor((width - gapPx * (columns - 1)) / columns) : undefined;
  const onLayout = (event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    if (nextWidth > 0 && Math.abs(nextWidth - measuredWidth) > 1) {
      setMeasuredWidth(nextWidth);
    }
  };
  return (
    <View onLayout={onLayout} style={[styles.grid, { gap: gapPx }]} testID={testID}>
      {Children.toArray(children).map((child, index) => (
        // Keyed by the child's own key (stable ids), so reordering never remounts a cell and
        // replays its entrance.
        <View
          key={isValidElement(child) && child.key !== null ? child.key : index}
          style={cellWidth ? { width: cellWidth } : styles.fallback}
        >
          {child}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: '100%' },
  fallback: { width: '100%' },
}));
