import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Card,
  Icon,
  IconButton,
  PhotoThumb,
  PressableScale,
  StatusChip,
  Switch,
} from '@/components';
import { formatRupiah } from '@/lib/format';
import { makeStyles } from '@/theme';

import type { MenuItem } from '../api';
import { categoryLabel } from '../CategoryPicker';

type MenuCardProps = {
  item: MenuItem;
  /** 'tile' from tablet up; 'row' on phones, where the photo sits beside the text. */
  variant: 'tile' | 'row';
  /** True while one of the canteen's open offers uses this item. */
  offered: boolean;
  onEdit: () => void;
  onToggle: (active: boolean) => void;
  onActions: () => void;
};

/**
 * One item on the menu shelf (Direction A, Rak Menu). The photo leads, the name and normal price
 * follow, and the explicit Aktif switch is the only control that writes on this card. Delete moved
 * into the overflow sheet. Inactive items keep their place in the shelf, dashed and explained.
 */
export function MenuCard({ item, variant, offered, onEdit, onToggle, onActions }: MenuCardProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const category = item.category ? categoryLabel(t, item.category) : t('menu.noCategory');
  const editLabel = t('menu.editA11y', { name: item.name });
  const actionsLabel = t('menu.actionsA11y', { name: item.name });
  const stateLabel = item.is_active ? t('menu.active') : t('menu.inactive');

  const photo = (
    <PressableScale
      onPress={onEdit}
      accessibilityRole="button"
      accessibilityLabel={editLabel}
      style={item.is_active ? null : styles.inactivePhoto}
      testID={`menu-edit-${item.id}`}
    >
      <PhotoThumb
        path={item.photo_path}
        label={item.name}
        category={item.category}
        variant="card"
        style={variant === 'tile' ? styles.tilePhoto : styles.rowPhoto}
      />
    </PressableScale>
  );

  if (variant === 'row') {
    return (
      <Card
        padding="md"
        style={[styles.card, item.is_active ? null : styles.inactiveCard]}
        testID={`menu-row-${item.id}`}
      >
        <View style={styles.row}>
          {photo}
          <View style={styles.rowBody}>
            <View style={styles.titleRow}>
              <AppText variant="titleMd" numberOfLines={2} style={styles.title}>
                {item.name}
              </AppText>
              <IconButton
                icon="ellipsis"
                accessibilityLabel={actionsLabel}
                onPress={onActions}
                testID={`menu-actions-${item.id}`}
              />
            </View>
            <View style={styles.metaRow}>
              <AppText
                variant="labelSm"
                color="textMuted"
                numberOfLines={1}
                style={styles.metaText}
              >
                {category}
              </AppText>
              <ShelfLifeChip hours={item.shelf_life_hours} />
            </View>
            <View style={styles.priceRow}>
              <AppText variant="titleMd">{formatRupiah(item.normal_price)}</AppText>
              {offered ? (
                <StatusChip tone="primary" icon="tag" label={t('menu.activeOfferChip')} />
              ) : null}
            </View>
            {item.is_active ? null : (
              <AppText variant="labelSm" color="textMuted">
                {t('menu.inactiveNote')}
              </AppText>
            )}
            <View style={styles.switchRow}>
              <AppText variant="labelMd" color={item.is_active ? 'text' : 'textMuted'}>
                {stateLabel}
              </AppText>
              <Switch
                label={t('menu.activeA11y', { name: item.name })}
                labelHidden
                value={item.is_active}
                onValueChange={onToggle}
                testID={`menu-active-${item.id}`}
              />
            </View>
          </View>
        </View>
      </Card>
    );
  }

  return (
    <Card
      padding="none"
      style={[styles.card, item.is_active ? null : styles.inactiveCard]}
      testID={`menu-row-${item.id}`}
    >
      {photo}
      <View style={styles.tileBody}>
        <View style={styles.titleRow}>
          <AppText variant="titleMd" numberOfLines={2} style={styles.title}>
            {item.name}
          </AppText>
          <IconButton
            icon="ellipsis"
            accessibilityLabel={actionsLabel}
            onPress={onActions}
            testID={`menu-actions-${item.id}`}
          />
        </View>
        <View style={styles.metaRow}>
          <AppText variant="labelSm" color="textMuted" numberOfLines={1} style={styles.metaText}>
            {category}
          </AppText>
          <ShelfLifeChip hours={item.shelf_life_hours} />
        </View>
        <View style={styles.priceRow}>
          <AppText variant="titleMd">{formatRupiah(item.normal_price)}</AppText>
          {offered ? (
            <StatusChip tone="primary" icon="tag" label={t('menu.activeOfferChip')} />
          ) : null}
        </View>
        {item.is_active ? null : (
          <AppText variant="labelSm" color="textMuted">
            {t('menu.inactiveNote')}
          </AppText>
        )}
        <View style={styles.switchRow}>
          <AppText variant="labelMd" color={item.is_active ? 'text' : 'textMuted'}>
            {stateLabel}
          </AppText>
          <Switch
            label={t('menu.activeA11y', { name: item.name })}
            labelHidden
            value={item.is_active}
            onValueChange={onToggle}
            testID={`menu-active-${item.id}`}
          />
        </View>
      </View>
    </Card>
  );
}

function ShelfLifeChip({ hours }: { hours: number }) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <View style={styles.shelfChip}>
      <Icon name="clock" size="xs" color="textMuted" />
      <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
        {t('menu.shelfLifeChip', { count: hours })}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: { gap: 0, overflow: 'hidden' },
  inactiveCard: {
    borderWidth: t.layout.hairline,
    borderStyle: 'dashed',
    borderColor: t.colors.borderInput,
  },
  tilePhoto: { width: '100%', borderRadius: 0 },
  inactivePhoto: { opacity: t.opacity.pressed },
  tileBody: { padding: t.layout.cardPadding, gap: t.spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  rowPhoto: {
    width: t.layout.menuRowThumb,
    height: t.layout.menuRowThumb,
    aspectRatio: 1,
    borderRadius: t.radius.md,
  },
  rowBody: { flex: 1, minWidth: 0, gap: t.spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xs },
  title: { flex: 1, minWidth: 0 },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: t.spacing.xs,
  },
  metaText: { flexShrink: 1 },
  shelfChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: t.spacing.xs / 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: t.spacing.sm,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.md,
    marginTop: t.spacing.xs,
  },
}));
