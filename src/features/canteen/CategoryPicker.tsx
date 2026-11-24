import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Chip,
  ErrorState,
  IconButton,
  JellyRadio,
  Skeleton,
  TextField,
} from '@/components';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { addCategory, canteenKeys, deleteCategory, type MenuCategory } from './api';
import { CATEGORY_NAME_MAX, CATEGORY_NAME_MIN, isDefaultSlug } from './menuForm';

/** Label of a category: defaults through i18n (by slug or by their stored name), custom as typed. */
export function categoryLabel(
  t: TFunction,
  category: { name: string; slug?: string | null } | string,
): string {
  const name = typeof category === 'string' ? category : category.name;
  const slug = typeof category === 'string' ? name.toLowerCase() : (category.slug ?? '');
  return isDefaultSlug(slug) ? t(`menu.categories.${slug}`) : name;
}

type Props = {
  categories: MenuCategory[];
  loading: boolean;
  loadError: string | null;
  onRetry: () => void;
  selectedId: string;
  onSelect: (id: string) => void;
  error: string | null;
  disabled?: boolean;
  /** Marks the label "Wajib": the database requires a category for every menu item. */
  required?: boolean;
};

/** Category chips (five defaults plus the canteen's own), an inline "add" chip and a small manager. */
export function CategoryPicker({
  categories,
  loading,
  loadError,
  onRetry,
  selectedId,
  onSelect,
  error,
  disabled = false,
  required = false,
}: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [managing, setManaging] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);

  const add = useMutation({
    mutationFn: () => addCategory(name.trim()),
    onSuccess: async (id) => {
      setName('');
      setAdding(false);
      await queryClient.invalidateQueries({ queryKey: canteenKeys.categories });
      onSelect(id);
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteCategory(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: canteenKeys.categories }),
  });

  function submit() {
    const trimmed = name.trim();
    if (trimmed.length < CATEGORY_NAME_MIN || trimmed.length > CATEGORY_NAME_MAX) {
      setNameError(t('menu.categoryNameError', { min: CATEGORY_NAME_MIN, max: CATEGORY_NAME_MAX }));
      return;
    }
    setNameError(null);
    add.mutate();
  }

  const custom = categories.filter((c) => !c.is_default);

  return (
    <View style={styles.group}>
      <View style={styles.labelRow}>
        <AppText variant="labelMd">{t('menu.category')}</AppText>
        {required ? (
          <AppText variant="labelSm" color="textMuted">
            {t('menu.required')}
          </AppText>
        ) : null}
      </View>
      {loading ? (
        <Skeleton height={36} radius="pill" />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={onRetry} />
      ) : (
        <JellyRadio
          label={t('menu.category')}
          wrap
          options={categories.map((c) => ({
            value: c.id,
            label: categoryLabel(t, c),
            disabled,
            testID: `menu-category-${c.slug ?? c.id}`,
          }))}
          value={selectedId === '' ? null : selectedId}
          onChange={onSelect}
          trailing={
            <Chip
              icon="plus"
              label={t('menu.addCategory')}
              selected={adding}
              onPress={() => setAdding((v) => !v)}
              disabled={disabled}
              testID="menu-category-add"
            />
          }
        />
      )}
      {error ? (
        <AppText variant="labelSm" color="danger" role="alert">
          {error}
        </AppText>
      ) : null}
      {adding ? (
        <View style={styles.addRow}>
          <View style={styles.addField}>
            <TextField
              label={t('menu.newCategory')}
              placeholder={t('menu.newCategoryPlaceholder')}
              value={name}
              onChangeText={setName}
              maxLength={CATEGORY_NAME_MAX}
              error={nameError ?? (add.isError ? rpcErrorText(t, add.error) : undefined)}
              onSubmitEditing={submit}
              testID="menu-category-name"
            />
          </View>
          <Button
            label={t('menu.addCategorySave')}
            size="compact"
            onPress={submit}
            loading={add.isPending}
            testID="menu-category-save"
          />
        </View>
      ) : null}
      {custom.length > 0 ? (
        <Button
          label={managing ? t('menu.manageCategoriesDone') : t('menu.manageCategories')}
          variant="ghost"
          size="compact"
          onPress={() => setManaging((v) => !v)}
        />
      ) : null}
      {managing ? (
        <View style={styles.manage}>
          {custom.map((c) => (
            <View key={c.id} style={styles.manageRow}>
              <View style={styles.manageText}>
                <AppText variant="bodyMedium">{c.name}</AppText>
                <AppText variant="labelSm" color="textMuted">
                  {t('menu.categoryUsed', { count: c.menu_count })}
                </AppText>
              </View>
              <IconButton
                icon="trash-2"
                tone="danger"
                accessibilityLabel={t('menu.deleteCategoryA11y', { name: c.name })}
                onPress={() => remove.mutate(c.id)}
                disabled={c.menu_count > 0 || remove.isPending}
              />
            </View>
          ))}
          {remove.isError ? (
            <AppText variant="labelSm" color="danger" role="alert">
              {rpcErrorText(t, remove.error)}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  group: { gap: t.spacing.sm },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: t.spacing.sm },
  addField: { flex: 1, minWidth: 0 },
  manage: {
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceAlt,
  },
  manageRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  manageText: { flex: 1, minWidth: 0 },
}));
