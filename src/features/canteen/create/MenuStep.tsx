import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Icon, PhotoThumb, PressableScale, ResponsiveGrid } from '@/components';
import { formatCount, formatRupiah } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import type { MenuItem } from '../api';

type MenuStepProps = {
  items: MenuItem[];
  selectedId: string;
  leftoverOf: (id: string) => number | null;
  onSelect: (item: MenuItem) => void;
  error?: string;
};

export function MenuStep({ items, selectedId, leftoverOf, onSelect, error }: MenuStepProps) {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();

  return (
    <View style={styles.wrap}>
      <ResponsiveGrid
        minItemWidth={theme.layout.menuTileMin}
        maxColumns={4}
        gap="sm"
        testID="listing-menu-grid"
      >
        {items.map((item) => {
          const selected = item.id === selectedId;
          const left = leftoverOf(item.id);
          const leftoverLabel =
            left !== null
              ? t('offers.stockLeft', { value: formatCount(left, i18n.language) })
              : t('createListing.notLogged');
          return (
            <PressableScale
              key={item.id}
              containerStyle={styles.tileContainer}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={t('createListing.menuItemA11y', {
                name: item.name,
                price: formatRupiah(item.normal_price),
              })}
              accessibilityHint={leftoverLabel}
              onPress={() => onSelect(item)}
              style={[styles.tile, selected ? styles.tileSelected : null]}
              testID={`listing-item-${item.id}`}
            >
              <View style={styles.media}>
                <PhotoThumb
                  variant="card"
                  path={item.photo_path}
                  label={item.name}
                  category={item.category}
                />
                {selected ? (
                  <View style={styles.check}>
                    <Icon name="check" size="sm" color="onPrimary" />
                  </View>
                ) : null}
              </View>
              <AppText variant="bodyStrong" numberOfLines={2}>
                {item.name}
              </AppText>
              <AppText
                variant="labelSm"
                color={left !== null ? 'success' : 'textMuted'}
                numberOfLines={1}
              >
                {leftoverLabel}
              </AppText>
              <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
                {formatRupiah(item.normal_price)}
              </AppText>
            </PressableScale>
          );
        })}
      </ResponsiveGrid>
      {error ? (
        <AppText variant="labelSm" color="danger" role="alert">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.md },
  tileContainer: { width: '100%' },
  tile: {
    width: '100%',
    gap: t.spacing.xs,
    padding: t.spacing.sm,
    borderRadius: t.radius.card,
    borderWidth: t.layout.focusRingWidth,
    borderColor: 'transparent',
    backgroundColor: t.colors.surface,
    ...t.elevation,
  },
  tileSelected: { borderColor: t.colors.primaryBright, backgroundColor: t.colors.primarySoft },
  media: { position: 'relative' },
  check: {
    position: 'absolute',
    top: t.spacing.sm,
    right: t.spacing.sm,
    width: t.layout.icon.xl,
    height: t.layout.icon.xl,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
