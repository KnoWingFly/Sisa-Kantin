import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  FadeRise,
  FadeSwap,
  Icon,
  JellyRadio,
  ResponsiveGrid,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
} from '@/components';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { useSession } from '@/features/auth/SessionProvider';
import { useBreakpoint } from '@/lib/useBreakpoint';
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
import { CanteenOfferCard } from './offers/CanteenOfferCard';
import { OfferSummary } from './offers/OfferSummary';
import { useCanteenRealtime } from './useCanteenRealtime';

/**
 * Penawaran (direction: Etalase). The header answers "what is still on the tray right now"; the
 * board below is photo-first, one flat card per offer, with the stock composition and the pickup
 * deadline as the only urgency signal. Business rules, edit sheet and cancel/delete dialog are
 * unchanged.
 */
export function OffersScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const { breakpoint } = useBreakpoint();
  const compactAction = breakpoint === 'phone';
  const [filter, setFilter] = useState<ListingFilter>('active');
  const [availability, setAvailability] = useState<'all' | 'available' | 'soldOut'>('all');
  const [editing, setEditing] = useState<CanteenListing | null>(null);
  const [removing, setRemoving] = useState<CanteenListing | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeId, setNoticeId] = useState(0);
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
      showNotice(
        outcome === 'deleted'
          ? t('offers.removedDeleted')
          : t('offers.removedCancelled', { count: reserved }),
      );
      void queryClient.invalidateQueries({ queryKey: ['canteen'] });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
    },
  });

  function showNotice(message: string) {
    setNotice(message);
    setNoticeId((current) => current + 1);
  }

  // The notice is a confirmation, not a page fixture: it clears itself after a few seconds.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice, noticeId]);

  const all = listings.data ?? [];
  const isSoldOut = (listing: CanteenListing) => listing.quantity_available <= 0;
  // Availability only applies to open offers (Aktif); Riwayat is already final.
  const items =
    filter === 'active' && availability !== 'all'
      ? all.filter((listing) => (availability === 'soldOut') === isSoldOut(listing))
      : all;
  const addButton = (
    <Button
      label={compactAction ? t('offers.addShort') : t('offers.add')}
      accessibilityLabel={t('offers.add')}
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
      >
        <OfferSummary
          mode={filter}
          listings={all}
          pending={listings.isPending}
          error={listings.isError}
        />
      </ScreenHeader>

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
              onChange={(next) => {
                setNotice(null);
                setFilter(next);
              }}
            />
          </View>
          {addButton}
        </View>

        {filter === 'active' ? (
          <JellyRadio
            label={t('offers.availabilityLabel')}
            wrap
            gap={theme.spacing.sm}
            options={(['all', 'available', 'soldOut'] as const).map((value) => ({
              value,
              label: t(`offers.availability.${value}`, {
                count:
                  value === 'all'
                    ? all.length
                    : all.filter((listing) => (value === 'soldOut') === isSoldOut(listing)).length,
              }),
              testID: `offers-availability-${value}`,
            }))}
            value={availability}
            onChange={setAvailability}
          />
        ) : null}

        {notice ? (
          <FadeRise key={noticeId} style={styles.noticeWrap}>
            <View style={styles.notice} role="status" testID="offers-notice">
              <Icon name="circle-check" size="sm" color="success" />
              <AppText variant="labelMd" color="success" style={styles.flex}>
                {notice}
              </AppText>
            </View>
          </FadeRise>
        ) : null}

        <FadeSwap swapKey={`${filter}-${availability}`} style={styles.listWrap}>
          {listings.isPending ? (
            <ResponsiveGrid
              minItemWidth={theme.layout.listingCardMin}
              maxColumns={3}
              gap="md"
              testID="offers-grid-skeleton"
            >
              {[0, 1, 2].map((cell) => (
                <View key={cell} aria-hidden>
                  <OfferSkeleton />
                </View>
              ))}
            </ResponsiveGrid>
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
              message={
                filter === 'active'
                  ? all.length > 0
                    ? t('offers.emptyFilteredMessage')
                    : t('offers.emptyActiveMessage')
                  : undefined
              }
              action={
                filter === 'active'
                  ? all.length > 0
                    ? { label: t('offers.showAll'), onPress: () => setAvailability('all') }
                    : { label: t('offers.add'), onPress: () => router.push('/canteen/listing/new') }
                  : undefined
              }
            />
          ) : (
            <ResponsiveGrid
              minItemWidth={theme.layout.listingCardMin}
              maxColumns={3}
              gap="md"
              testID="offers-grid"
            >
              {items.map((listing, index) => (
                <FadeRise key={listing.id} index={index}>
                  <CanteenOfferCard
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
        </FadeSwap>
      </View>

      {editing ? (
        <EditListingSheet
          key={editing.id}
          listing={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            showNotice(t('offers.saved'));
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
              block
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
              block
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

function OfferSkeleton() {
  const styles = useStyles();
  return (
    <Card padding="none" style={styles.skeletonCard}>
      <Skeleton height={190} radius="sm" />
      <View style={styles.skeletonBody}>
        <Skeleton height={22} width="72%" />
        <Skeleton height={30} width="46%" />
        <Skeleton height={6} radius="pill" />
        <Skeleton height={16} width="58%" />
        <Skeleton height={16} width="42%" />
      </View>
    </Card>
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

const useStyles = makeStyles((t) => ({
  body: { paddingHorizontal: t.layout.gutter, paddingVertical: t.spacing.lg, gap: t.spacing.md },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  listWrap: { gap: t.spacing.md },
  noticeWrap: { width: '100%' },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.button,
    backgroundColor: t.colors.successSoft,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.successBorder,
  },
  skeletonCard: { overflow: 'hidden' },
  skeletonBody: { padding: t.layout.cardPadding, gap: t.spacing.md },
  consequences: { gap: t.spacing.sm },
  consequence: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
}));
