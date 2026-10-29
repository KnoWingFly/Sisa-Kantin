import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FadeIn,
  Loading,
  PhotoThumb,
  Screen,
  ScreenHeader,
  Switch,
} from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { canteenKeys, fetchMenu, setMenuItemActive, type MenuItem } from './api';
import { MenuFormSheet } from './MenuFormSheet';

type FormState = { item: MenuItem | null; key: number } | null;

export function MenuScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const [form, setForm] = useState<FormState>(null);
  const [opened, setOpened] = useState(0);

  const menu = useQuery({
    queryKey: canteenKeys.menu,
    queryFn: () => fetchMenu(canteenId as string),
    enabled: canteenId !== null,
  });

  const toggle = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => setMenuItemActive(id, active),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['canteen'] }),
  });

  // Each opening mounts a fresh form (key), so no state leaks between items.
  function open(item: MenuItem | null) {
    setOpened((n) => n + 1);
    setForm({ item, key: opened + 1 });
  }

  return (
    <Screen width="form">
      <ScreenHeader
        title={t('menu.title')}
        subtitle={t('menu.subtitle')}
        action={
          <Button
            label={t('menu.addTitle')}
            icon="plus"
            onPress={() => open(null)}
            disabled={canteenId === null}
            testID="menu-add"
          />
        }
      />

      {toggle.error ? (
        <AppText color="danger" role="alert">
          {rpcErrorText(t, toggle.error)}
        </AppText>
      ) : null}

      {menu.isPending ? (
        <Loading />
      ) : menu.isError ? (
        <ErrorState message={rpcErrorText(t, menu.error)} onRetry={() => void menu.refetch()} />
      ) : menu.data.length === 0 ? (
        <EmptyState
          icon="utensils"
          title={t('menu.emptyTitle')}
          message={t('menu.emptyMessage')}
          action={{ label: t('menu.addTitle'), onPress: () => open(null) }}
        />
      ) : (
        <Card padding="none" style={styles.list}>
          {menu.data.map((item, index) => (
            <FadeIn key={item.id} index={index}>
              <View
                style={[styles.row, index > 0 ? styles.divider : null]}
                testID={`menu-row-${item.id}`}
              >
                <PhotoThumb
                  path={item.photo_path}
                  label={item.name}
                  category={item.category}
                  variant="thumb"
                  testID={`menu-thumb-${item.id}`}
                />
                <View style={styles.info}>
                  <AppText variant="bodyStrong" numberOfLines={2}>
                    {item.name}
                  </AppText>
                  <AppText variant="caption" color="textMuted" numberOfLines={1}>
                    {[formatRupiah(item.normal_price), item.category].filter(Boolean).join(' · ')}
                  </AppText>
                  {item.is_active ? null : <Badge label={t('menu.inactive')} tone="neutral" />}
                </View>
                <View style={styles.actions}>
                  <Switch
                    label={t('menu.activeA11y', { name: item.name })}
                    value={item.is_active}
                    onValueChange={(active) => toggle.mutate({ id: item.id, active })}
                    disabled={toggle.isPending}
                    labelHidden
                    testID={`menu-active-${item.id}`}
                  />
                  <Button
                    label={t('menu.edit')}
                    accessibilityLabel={t('menu.editA11y', { name: item.name })}
                    icon="pencil"
                    variant="ghost"
                    onPress={() => open(item)}
                    testID={`menu-edit-${item.id}`}
                  />
                </View>
              </View>
            </FadeIn>
          ))}
        </Card>
      )}

      {form && canteenId ? (
        <MenuFormSheet
          key={form.key}
          item={form.item}
          canteenId={canteenId}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            void queryClient.invalidateQueries({ queryKey: ['canteen'] });
          }}
        />
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  list: { gap: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: t.spacing.md,
    padding: t.spacing.md,
  },
  divider: { borderTopWidth: t.layout.hairline, borderTopColor: t.colors.border },
  info: { flex: 1, minWidth: t.layout.headerTitleMin / 2, gap: t.spacing.xs },
  actions: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
}));
