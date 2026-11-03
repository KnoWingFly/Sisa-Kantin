import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Icon, PressableScale, StatusChip } from '@/components';
import { SimulatedBadge } from '@/components/SimulatedBadge';
import { makeStyles } from '@/theme';

import type { CanteenResult } from './api';

type Props = {
  canteen: CanteenResult;
  onPress: () => void;
  divider?: boolean;
};

/** One canteen in the Beranda list: icon tile, name, location, matched menus and offer count. */
export function CanteenResultRow({ canteen, onPress, divider = false }: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const offers =
    canteen.openCount > 0
      ? t('search.openOffers', { count: canteen.openCount })
      : t('search.noOpenOffers');
  return (
    <PressableScale
      accessibilityRole="link"
      accessibilityLabel={[canteen.name, canteen.location, offers].filter(Boolean).join(', ')}
      onPress={onPress}
      style={[styles.row, divider ? styles.divider : null]}
      testID={`canteen-${canteen.id}`}
    >
      <View style={styles.tile}>
        <Icon name="store" size="lg" color="primaryText" />
      </View>
      <View style={styles.text}>
        <View style={styles.nameRow}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
            {canteen.name}
          </AppText>
          {canteen.isSimulated ? <SimulatedBadge /> : null}
        </View>
        {canteen.location ? (
          <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
            {canteen.location}
          </AppText>
        ) : null}
        {canteen.matchedMenus.length > 0 ? (
          <AppText variant="labelSm" color="text" numberOfLines={1}>
            {t('search.matchedMenus', { menus: canteen.matchedMenus.join(', ') })}
          </AppText>
        ) : null}
        {canteen.openCount > 0 ? (
          <StatusChip tone="urgency" icon="tag" label={offers} />
        ) : (
          <AppText variant="labelSm" color="textMuted">
            {offers}
          </AppText>
        )}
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
  divider: { borderBottomWidth: t.layout.hairline, borderBottomColor: t.colors.border },
  tile: {
    width: t.layout.iconTileLg,
    height: t.layout.iconTileLg,
    borderRadius: t.radius.thumb,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  text: { flex: 1, minWidth: 0, gap: t.spacing.xs, alignItems: 'flex-start' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, alignSelf: 'stretch' },
  shrink: { flexShrink: 1 },
}));
