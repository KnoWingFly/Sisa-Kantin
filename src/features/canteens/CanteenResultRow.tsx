import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Icon, PressableScale, StatusChip } from '@/components';
import { SimulatedBadge } from '@/components/SimulatedBadge';
import { makeStyles } from '@/theme';

import type { CanteenResult } from './api';
import { displayCanteenName, sameText } from './display';

type Props = {
  canteen: CanteenResult;
  onPress: () => void;
  divider?: boolean;
  /** 'row' inside the shared list card; 'card' as its own surface in the desktop grid. */
  variant?: 'row' | 'card';
};

/** One canteen in the Beranda list: icon tile, name, location, matched menus and offer count. */
export function CanteenResultRow({ canteen, onPress, divider = false, variant = 'row' }: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const name = displayCanteenName(canteen.name);
  const location = canteen.location.trim();
  // A location that just repeats the name is noise, not a second line.
  const showLocation = location.length > 0 && !sameText(location, canteen.name);
  const hasOffers = canteen.openCount > 0;
  const offers = hasOffers
    ? t('search.openOffers', { count: canteen.openCount })
    : t('search.noOpenOffers');
  const label = [name, showLocation ? location : '', offers].filter(Boolean).join(', ');

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        variant === 'card' ? styles.card : null,
        divider ? styles.divider : null,
        pressed ? styles.pressed : null,
      ]}
      testID={`canteen-${canteen.id}`}
    >
      <View style={styles.tile}>
        <Icon name="store" size="lg" color="primaryText" />
      </View>
      <View style={styles.text}>
        <View style={styles.nameRow}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
            {name}
          </AppText>
          {canteen.isSimulated ? <SimulatedBadge /> : null}
        </View>
        {showLocation ? (
          <View style={styles.locationRow}>
            <Icon name="map-pin" size="xs" color="textMuted" />
            <AppText variant="labelSm" color="textMuted" numberOfLines={1} style={styles.shrink}>
              {location}
            </AppText>
          </View>
        ) : null}
        {canteen.matchedMenus.length > 0 ? (
          <AppText variant="labelSm" color="text" numberOfLines={1}>
            {t('search.matchedMenus', { menus: canteen.matchedMenus.join(', ') })}
          </AppText>
        ) : null}
        <StatusChip
          tone={hasOffers ? 'success' : 'neutral'}
          icon="tag"
          label={offers}
          testID={`canteen-offers-${canteen.id}`}
        />
      </View>
      <Icon name="chevron-right" size="md" color="textMuted" />
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.layout.cardPadding,
    minHeight: t.layout.tableRowMin,
  },
  card: {
    // In the grid the row stretches to its tallest cell, so the card fills that height instead of
    // leaving ragged bottoms beside a card with a location or matched menus.
    flexGrow: 1,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    ...t.elevation,
  },
  divider: { borderBottomWidth: t.layout.hairline, borderBottomColor: t.colors.border },
  pressed: { backgroundColor: t.colors.surfaceAlt },
  tile: {
    width: t.layout.iconTileLg,
    height: t.layout.iconTileLg,
    borderRadius: t.radius.thumb,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  text: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    gap: t.spacing.xs,
    alignItems: 'flex-start',
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, alignSelf: 'stretch' },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs, maxWidth: '100%' },
  shrink: { flexShrink: 1 },
}));
