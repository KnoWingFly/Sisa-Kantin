import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Switch, Text, View } from 'react-native';

import { Button, EmptyState, ErrorState, Loading, Screen, TextField, Title } from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import { canteenKeys, createMenuItem, fetchMenu, updateMenuItem, type MenuItem } from './api';
import { parseMenuForm, type MenuFormErrorKey, type MenuFormInput } from './menuForm';

const EMPTY: MenuFormInput = { name: '', price: '', category: '', isActive: true };

export function MenuScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MenuFormInput>(EMPTY);
  const [errors, setErrors] = useState<
    Partial<Record<'name' | 'price' | 'category', MenuFormErrorKey>>
  >({});

  const menu = useQuery({
    queryKey: canteenKeys.menu,
    queryFn: () => fetchMenu(canteenId as string),
    enabled: canteenId !== null,
  });

  const save = useMutation({
    mutationFn: async () => {
      const parsed = parseMenuForm(form);
      if (!parsed.ok) {
        setErrors(parsed.errors);
        return false;
      }
      setErrors({});
      if (editingId) await updateMenuItem(editingId, parsed.value);
      else await createMenuItem(canteenId as string, parsed.value);
      return true;
    },
    onSuccess: (saved) => {
      if (!saved) return;
      setForm(EMPTY);
      setEditingId(null);
      void queryClient.invalidateQueries({ queryKey: ['canteen'] });
    },
  });

  function edit(item: MenuItem) {
    save.reset();
    setErrors({});
    setEditingId(item.id);
    setForm({
      name: item.name,
      price: String(item.normal_price),
      category: item.category,
      isActive: item.is_active,
    });
  }

  return (
    <Screen width="form">
      <Title subtitle={t('menu.subtitle')}>{t('menu.title')}</Title>

      <View style={styles.card}>
        <Text style={styles.cardTitle} role="heading" aria-level={2}>
          {editingId ? t('menu.editTitle') : t('menu.addTitle')}
        </Text>
        <TextField
          label={t('menu.name')}
          value={form.name}
          onChangeText={(name) => setForm((f) => ({ ...f, name }))}
          maxLength={120}
          error={errors.name ? t(errors.name, { max: 120 }) : undefined}
          testID="menu-name"
        />
        <TextField
          label={t('menu.price')}
          value={form.price}
          onChangeText={(price) => setForm((f) => ({ ...f, price: price.replace(/\D/g, '') }))}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={8}
          error={errors.price ? t(errors.price) : undefined}
          testID="menu-price"
        />
        <TextField
          label={t('menu.category')}
          value={form.category}
          onChangeText={(category) => setForm((f) => ({ ...f, category }))}
          maxLength={60}
          error={errors.category ? t(errors.category, { max: 60 }) : undefined}
          testID="menu-category"
        />
        <View style={styles.switchRow}>
          <Text style={styles.body} nativeID="menu-active-label">
            {t('menu.active')}
          </Text>
          <Switch
            value={form.isActive}
            onValueChange={(isActive) => setForm((f) => ({ ...f, isActive }))}
            accessibilityLabel={t('menu.active')}
            trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
          />
        </View>
        {save.error ? (
          <Text style={styles.error} role="alert">
            {rpcErrorText(t, save.error)}
          </Text>
        ) : null}
        <Button
          label={editingId ? t('menu.saveChanges') : t('menu.add')}
          onPress={() => save.mutate()}
          loading={save.isPending}
          testID="menu-save"
        />
        {editingId ? (
          <Button
            label={t('menu.cancelEdit')}
            variant="link"
            onPress={() => {
              setEditingId(null);
              setForm(EMPTY);
              setErrors({});
            }}
          />
        ) : null}
      </View>

      {menu.isPending ? (
        <Loading />
      ) : menu.isError ? (
        <ErrorState message={rpcErrorText(t, menu.error)} onRetry={() => void menu.refetch()} />
      ) : menu.data.length === 0 ? (
        <EmptyState title={t('menu.emptyTitle')} message={t('menu.emptyMessage')} />
      ) : (
        menu.data.map((item) => (
          <View key={item.id} style={[styles.row, !item.is_active && styles.inactive]}>
            <View style={styles.flex}>
              <Text style={styles.rowTitle}>{item.name}</Text>
              <Text style={styles.muted}>
                {[
                  formatRupiah(item.normal_price),
                  item.category,
                  item.is_active ? null : t('menu.inactive'),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
            <Button
              label={t('menu.edit')}
              variant="secondary"
              onPress={() => edit(item)}
              accessibilityLabel={t('menu.editA11y', { name: item.name })}
            />
          </View>
        ))
      )}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    gap: t.spacing.md,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  cardTitle: { ...t.type.title3, color: t.colors.text },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  body: { ...t.type.body, color: t.colors.text },
  error: { ...t.type.body, color: t.colors.danger },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  inactive: { opacity: 0.7 },
  flex: { flex: 1, gap: 2 },
  rowTitle: { ...t.type.label, color: t.colors.text },
  muted: { ...t.type.caption, color: t.colors.textMuted },
}));
