import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  Chip,
  ConsumeByChip,
  Dialog,
  EmptyState,
  ErrorState,
  FadeRise,
  Icon,
  PhotoThumb,
  PriceTag,
  ResponsiveGrid,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
  StatusChip,
  type StatusTone,
} from '@/components';
import { SimulatedBadge } from '@/components/SimulatedBadge';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { useSession } from '@/features/auth/SessionProvider';
import { formatTime } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import {
  canteenKeys,
  fetchCanteenListings,
  removeListing,
  type CanteenListing,
  type ListingFilter,
} from './api';
import { EditListingSheet } from './EditListingSheet';
import { useCanteenRealtime } from './useCanteenRealtime';

type DisplayStatus = 'active' | 'sold_out' | 'expired' | 'cancelled' | 'closed';

const STATUS: Record<DisplayStatus, { tone: StatusTone; key: `offers.status.${DisplayStatus}` }> = {
  active: { tone: 'success', key: 'offers.status.active' },
  sold_out: { tone: 'neutral', key: 'offers.status.sold_out' },
  expired: { tone: 'neutral', key: 'offers.status.expired' },
  cancelled: { tone: 'danger', key: 'offers.status.cancelled' },
  closed: { tone: 'neutral', key: 'offers.status.closed' },
};

function displayStatus(value: string): DisplayStatus {
  return value in STATUS ? (value as DisplayStatus) : 'closed';
}

/** Penawaran tab: the canteen's own offers, Aktif / Riwayat, with edit and cancel/delete. */
export function OffersScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const [filter, setFilter] = useState<ListingFilter>('active');
  const [availability, setAvailability] = useState<'all' | 'available' | 'soldOut'>('all');
  const [editing, setEditing] = useState<CanteenListing | null>(null);
  const [removing, setRemoving] = useState<CanteenListing | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useCanteenRealtime(canteenId);

  const listings = useQuery({
    queryKey: canteenKeys.listings(filter),
    queryFn: () => fetchCanteenListings(filter),
    enabled: canteenId !== null,
    refetchInterval: 60_000,
  });
  const remove = useMutation({
    mutationFn: (id: string) => removeListing(id),
    onSuccess: (outcome) => {
      const reserved = removing?.reserved_orders ?? 0;
      setRemoving(null);
      setNotice(
        outcome === 'deleted'
          ? t('offers.removedDeleted')
          : t('offers.removedCancelled', { count: reserved }),
      );
      void queryClient.invalidateQueries({ queryKey: ['canteen'] });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
    },
  });

  const all = listings.data ?? [];
  const isSoldOut = (l: CanteenListing) => l.quantity_available <= 0;
  // Availability only applies to open offers (Aktif); Riwayat is already final.
  const items =
    filter === 'active' && availability !== 'all'
      ? all.filter((l) => (availability === 'soldOut') === isSoldOut(l))
      : all;
  const addButton = (
    <Button
      label={t('offers.add')}
      icon="plus"
      size="compact"
      onPress={() => router.push('/canteen/listing/new')}
      testID="offers-add"
    />
  );

  return (
    <Screen
      padded={false}
      safeTop={false}
      refreshing={listings.isRefetching}
      onRefresh={() => void listings.refetch()}
      testID="canteen-offers"
    >
      <ScreenHeader
        variant="card"
        eyebrow={t('offers.eyebrow')}
        title={t('offers.title')}
        action={<NotificationBell tone="hero" />}
      />
      <View style={styles.body}>
        <View style={styles.toolbar}>
          <View style={styles.flex}>
            <SegmentedControl
              label={t('offers.filterLabel')}
              options={[
                { value: 'active', label: t('offers.tabActive'), testID: 'offers-tab-active' },
                { value: 'history', label: t('offers.tabHistory'), testID: 'offers-tab-history' },
              ]}
              value={filter}
              onChange={setFilter}
            />
          </View>
          {addButton}
        </View>
        {filter === 'active' ? (
          <View style={styles.chips} role="radiogroup" aria-label={t('offers.availabilityLabel')}>
            {(['all', 'available', 'soldOut'] as const).map((value) => (
              <Chip
                key={value}
                role="radio"
                label={t(`offers.availability.${value}`, {
                  count:
                    value === 'all'
                      ? all.length
                      : all.filter((l) => (value === 'soldOut') === isSoldOut(l)).length,
                })}
                selected={availability === value}
                onPress={() => setAvailability(value)}
                testID={`offers-availability-${value}`}
              />
            ))}
          </View>
        ) : null}
        {notice ? (
          <AppText variant="labelMd" color="success" role="status" testID="offers-notice">
            {notice}
          </AppText>
        ) : null}
        {listings.isPending ? (
          <View style={styles.list} aria-hidden>
            <Skeleton height={140} radius="md" />
            <Skeleton height={140} radius="md" />
          </View>
        ) : listings.isError ? (
          <ErrorState
            message={rpcErrorText(t, listings.error)}
            onRetry={() => listings.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon="tag"
            title={
              filter === 'history'
                ? t('offers.emptyHistory')
                : all.length > 0
                  ? t('offers.emptyFiltered')
                  : t('offers.emptyActive')
            }
            message={filter === 'active' ? t('offers.emptyActiveMessage') : undefined}
            action={
              filter === 'active'
                ? { label: t('offers.add'), onPress: () => router.push('/canteen/listing/new') }
                : undefined
            }
          />
        ) : (
          <ResponsiveGrid minItemWidth={theme.layout.gridCellMin} maxColumns={3} gap="sm">
            {items.map((listing, index) => (
              <FadeRise key={listing.id} index={index}>
                <OfferCard
                  listing={listing}
                  onEdit={
                    filter === 'active'
                      ? () => {
                          setNotice(null);
                          setEditing(listing);
                        }
                      : undefined
                  }
                  onRemove={
                    filter === 'active' || listing.total_orders === 0
                      ? () => {
                          setNotice(null);
                          remove.reset();
                          setRemoving(listing);
                        }
                      : undefined
                  }
                />
              </FadeRise>
            ))}
          </ResponsiveGrid>
        )}
      </View>

      {editing ? (
        <EditListingSheet
          key={editing.id}
          listing={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setNotice(t('offers.saved'));
          }}
        />
      ) : null}

      <Dialog
        visible={removing !== null}
        title={
          removing && removing.total_orders > 0 ? t('offers.cancelTitle') : t('offers.deleteTitle')
        }
        icon="trash-2"
        iconTone="danger"
        onClose={() => setRemoving(null)}
        dismissable={!remove.isPending}
        footer={
          <>
            <Button
              label={t('common.cancel')}
              variant="secondary"
              onPress={() => setRemoving(null)}
              disabled={remove.isPending}
            />
            <Button
              label={
                removing && removing.total_orders > 0
                  ? t('offers.cancelConfirm')
                  : t('offers.deleteConfirm')
              }
              variant="danger"
              onPress={() => removing && remove.mutate(removing.id)}
              loading={remove.isPending}
              testID="offers-remove-confirm"
            />
          </>
        }
      >
        {removing && removing.total_orders > 0 ? (
          <View style={styles.consequences}>
            <Consequence icon="circle-x" text={t('offers.cancelClose')} />
            <Consequence
              icon="bell"
              text={t('offers.cancelNotify', { count: removing.reserved_orders })}
            />
            <Consequence icon="history" text={t('offers.cancelKeep')} />
          </View>
        ) : (
          <AppText>{t('offers.deleteMessage')}</AppText>
        )}
        {remove.isError ? (
          <AppText color="danger" role="alert">
            {rpcErrorText(t, remove.error)}
          </AppText>
        ) : null}
      </Dialog>
    </Screen>
  );
}

function Consequence({ icon, text }: { icon: 'circle-x' | 'bell' | 'history'; text: string }) {
  const styles = useStyles();
  return (
    <View style={styles.consequence}>
      <Icon name={icon} size="md" color="textMuted" />
      <AppText style={styles.flex}>{text}</AppText>
    </View>
  );
}

function OfferCard({
  listing,
  onEdit,
  onRemove,
}: {
  listing: CanteenListing;
  onEdit?: () => void;
  onRemove?: () => void;
}) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const status = STATUS[displayStatus(listing.display_status)];
  return (
    <Card
      testID={`offer-${listing.id}`}
      style={listing.display_status === 'sold_out' ? styles.soldOut : undefined}
    >
      <View style={styles.card}>
        <View style={styles.row}>
          <PhotoThumb
            variant="thumb"
            path={listing.photo_path}
            label={listing.title}
            category={listing.category}
          />
          <View style={styles.text}>
            <View style={styles.titleRow}>
              <AppText variant="titleMd" numberOfLines={2} style={styles.flex}>
                {listing.title}
              </AppText>
              <StatusChip label={t(status.key)} tone={status.tone} />
            </View>
            <PriceTag
              normalPrice={listing.normal_price}
              discountPrice={listing.discount_price}
              hideBadge
            />
          </View>
        </View>
        <View style={styles.counts} accessibilityRole="text">
          <Count label={t('offers.remaining')} value={listing.quantity_available} />
          <Count label={t('offers.reserved')} value={listing.reserved_portions} />
          <Count label={t('offers.picked')} value={listing.picked_portions} />
        </View>
        <View style={styles.meta}>
          <View style={styles.metaItem}>
            <Icon name="clock" size="sm" color="textMuted" />
            <AppText variant="labelSm" color="textMuted">
              {t('offers.deadline', { time: formatTime(listing.pickup_deadline, i18n.language) })}
            </AppText>
          </View>
          <ConsumeByChip iso={listing.consume_by} />
          {listing.is_simulated ? <SimulatedBadge /> : null}
        </View>
        {onEdit || onRemove ? (
          <View style={styles.actions}>
            {onRemove ? (
              <Button
                label={listing.total_orders > 0 ? t('offers.cancel') : t('offers.delete')}
                variant="ghost"
                size="compact"
                onPress={onRemove}
                testID={`offer-remove-${listing.id}`}
              />
            ) : null}
            {onEdit ? (
              <Button
                label={t('offers.edit')}
                icon="pencil"
                variant="secondary"
                size="compact"
                onPress={onEdit}
                testID={`offer-edit-${listing.id}`}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </Card>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  const styles = useStyles();
  return (
    <View style={styles.count}>
      <AppText variant="titleMd" style={styles.tabular}>
        {value}
      </AppText>
      <AppText variant="labelSm" color="textMuted">
        {label}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  body: { paddingHorizontal: t.layout.gutter, paddingVertical: t.spacing.lg, gap: t.spacing.md },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  list: { gap: t.spacing.sm },
  card: { gap: t.spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  // Sold out: muted card, the "Habis" chip still says why.
  soldOut: { opacity: t.opacity.disabled, backgroundColor: t.colors.surfaceAlt },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  text: { flex: 1, minWidth: 0, gap: t.spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
  counts: {
    flexDirection: 'row',
    gap: t.spacing.md,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceAlt,
  },
  count: { flex: 1, minWidth: 0, alignItems: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.sm },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: t.spacing.sm },
  consequences: { gap: t.spacing.sm },
  consequence: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
}));
