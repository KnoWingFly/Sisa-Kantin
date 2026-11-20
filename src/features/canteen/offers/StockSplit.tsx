import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { makeStyles } from '@/theme';

type StockSplitProps = {
  /** Portions the offer started with. */
  total: number;
  /** Portions not reserved or picked up. */
  available: number;
  reserved: number;
  picked: number;
  testID?: string;
};

/**
 * One rail that shows where the portions went instead of three equal counters:
 * picked up (green), reserved (blue) and the quiet remainder still on the tray.
 * The numbers themselves live in the card copy; this is the glanceable shape.
 */
export function StockSplit({ total, available, reserved, picked, testID }: StockSplitProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const sum = picked + reserved + available;
  const denominator = total > 0 ? total : sum;
  const segments = [
    { key: 'picked', portions: picked, style: styles.picked },
    { key: 'reserved', portions: reserved, style: styles.reserved },
    { key: 'available', portions: available, style: styles.available },
  ].filter((segment) => segment.portions > 0);

  return (
    <View
      style={styles.track}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('offers.stockSplit', {
        picked,
        reserved,
        left: available,
        total: denominator,
      })}
      testID={testID}
    >
      {denominator <= 0 ? <View style={[styles.segment, styles.available, styles.grow]} /> : null}
      {segments.map((segment) => (
        <View
          key={segment.key}
          style={[styles.segment, segment.style, { flex: segment.portions }]}
        />
      ))}
      {denominator > sum ? (
        <View style={[styles.segment, styles.available, { flex: denominator - sum }]} />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  track: {
    width: '100%',
    height: t.layout.offerStockHeight,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    flexDirection: 'row',
    gap: t.layout.offerStockGap,
    overflow: 'hidden',
  },
  segment: { height: '100%', borderRadius: t.radius.pill },
  grow: { flex: 1 },
  picked: { backgroundColor: t.colors.success },
  reserved: { backgroundColor: t.colors.primary },
  available: { backgroundColor: t.colors.stockTrack },
}));
