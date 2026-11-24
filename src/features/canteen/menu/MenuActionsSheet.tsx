import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, BottomSheet, Button, PhotoThumb } from '@/components';
import { formatRupiah } from '@/lib/format';
import { makeStyles } from '@/theme';

import type { MenuItem } from '../api';
import { categoryLabel } from '../CategoryPicker';

type MenuActionsSheetProps = {
  item: MenuItem;
  /** True while an open offer uses this item (delete will be refused until it closes). */
  offered: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

/** Ubah and Hapus moved off the card into this sheet, so a tap on the card can keep its one job. */
export function MenuActionsSheet({
  item,
  offered,
  onClose,
  onEdit,
  onDelete,
}: MenuActionsSheetProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const category = item.category ? categoryLabel(t, item.category) : t('menu.noCategory');
  return (
    <BottomSheet
      visible
      title={t('menu.actionsTitle', { name: item.name })}
      onClose={onClose}
      testID="menu-actions-sheet"
    >
      <View style={styles.summary}>
        <PhotoThumb
          path={item.photo_path}
          label={item.name}
          category={item.category}
          variant="thumb"
        />
        <View style={styles.summaryText}>
          <AppText variant="bodyStrong">{category}</AppText>
          <AppText variant="labelSm" color="textMuted">
            {formatRupiah(item.normal_price)}
          </AppText>
        </View>
      </View>
      <AppText variant="labelSm" color="textMuted">
        {t('menu.actionsHint')}
      </AppText>
      {offered ? (
        <AppText variant="labelSm" color="textMuted">
          {t('menu.deleteBlocked')}
        </AppText>
      ) : null}
      <View style={styles.actions}>
        <Button
          label={t('menu.editTitle')}
          icon="pencil"
          variant="secondary"
          block
          onPress={onEdit}
          testID="menu-actions-edit"
        />
        <Button
          label={t('menu.deleteConfirm')}
          icon="trash-2"
          variant="danger"
          block
          onPress={onDelete}
          testID="menu-actions-delete"
        />
      </View>
    </BottomSheet>
  );
}

const useStyles = makeStyles((t) => ({
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.sm,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceAlt,
  },
  summaryText: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  actions: { gap: t.spacing.sm },
}));
