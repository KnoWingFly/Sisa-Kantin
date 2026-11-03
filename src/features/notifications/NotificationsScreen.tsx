import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  PressableScale,
  Screen,
  ScreenHeader,
  Skeleton,
  type IconName,
} from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { StudentPageHeader } from '@/features/student/StudentPageHeader';
import { formatRelative } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import {
  fetchNotifications,
  markAllRead,
  markRead,
  NOTIFICATION_PAGE,
  notificationKeys,
  type AppNotification,
  type NotificationType,
} from './api';
import { resolveTargetHref } from './routes';
import { notificationText } from './text';

const ICONS: Record<NotificationType, IconName> = {
  order_cancelled_by_canteen: 'circle-x',
  listing_changed: 'pencil',
  canteen_deactivated: 'store',
  order_expired: 'clock-alert',
  pickup_confirmed: 'circle-check',
  pickup_reminder: 'alarm-clock',
  new_reservation: 'ticket',
  order_cancelled_by_student: 'circle-x',
  bookmarked_menu_listed: 'heart',
};

/** In-app inbox (all roles): newest first, unread dot, tap marks read and opens the related screen. */
export function NotificationsScreen() {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const role = useSession().profile?.role ?? null;

  const list = useInfiniteQuery({
    queryKey: notificationKeys.list,
    queryFn: ({ pageParam }) => fetchNotifications(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) =>
      last.length < NOTIFICATION_PAGE
        ? undefined
        : (last[last.length - 1]?.created_at ?? undefined),
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
  const readAll = useMutation({ mutationFn: markAllRead, onSettled: refresh });
  const open = useMutation({
    mutationFn: async (item: AppNotification) => {
      if (!item.read_at) await markRead([item.id]);
      return item;
    },
    onSettled: refresh,
    onSuccess: async (item) => {
      const href = role ? await resolveTargetHref(role, item) : null;
      if (href) router.navigate(href);
    },
  });

  const items = list.data?.pages.flat() ?? [];
  const hasUnread = items.some((n) => !n.read_at);
  const headerAction = hasUnread ? (
    <Button
      label={t('notifications.markAll')}
      icon="check-check"
      variant="secondary"
      size="compact"
      onPress={() => readAll.mutate()}
      loading={readAll.isPending}
      testID="notifications-mark-all"
    />
  ) : undefined;

  return (
    <Screen
      padded={false}
      safeTop={false}
      refreshing={list.isRefetching}
      onRefresh={() => void list.refetch()}
      testID="notifications"
    >
      {role === 'student' ? (
        <StudentPageHeader
          back
          title={t('notifications.title')}
          action={headerAction}
          actionBelowOnPhone
          width="narrow"
        />
      ) : (
        <ScreenHeader back title={t('notifications.title')} action={headerAction} />
      )}
      <View style={styles.body}>
        {readAll.isError || open.isError ? (
          <AppText color="danger" role="alert">
            {rpcErrorText(t, readAll.error ?? open.error)}
          </AppText>
        ) : null}
        {list.isPending ? (
          <View style={styles.list} aria-hidden>
            <Skeleton height={72} radius="md" />
            <Skeleton height={72} radius="md" />
            <Skeleton height={72} radius="md" />
          </View>
        ) : list.isError ? (
          <ErrorState message={rpcErrorText(t, list.error)} onRetry={() => list.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon="bell"
            title={t('notifications.emptyTitle')}
            message={t('notifications.emptyMessage')}
          />
        ) : (
          <Card style={styles.list}>
            {items.map((item) => {
              const text = notificationText(t, item, i18n.language);
              const unread = !item.read_at;
              return (
                <PressableScale
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${unread ? t('notifications.unreadA11y') : ''}${text.title}. ${text.body}`}
                  onPress={() => open.mutate(item)}
                  style={styles.row}
                  testID={`notification-${item.id}`}
                >
                  <View style={[styles.icon, unread ? styles.iconUnread : null]}>
                    <Icon
                      name={item.type ? ICONS[item.type] : 'bell'}
                      size="md"
                      color={unread ? 'primaryText' : 'textMuted'}
                    />
                  </View>
                  <View style={styles.text}>
                    <AppText variant={unread ? 'bodyStrong' : 'bodyMedium'}>{text.title}</AppText>
                    <AppText variant="labelMd" color="textMuted">
                      {text.body}
                    </AppText>
                    <AppText variant="labelSm" color="textMuted">
                      {formatRelative(item.created_at, i18n.language)}
                    </AppText>
                  </View>
                  {unread ? <View style={styles.dot} aria-hidden /> : null}
                </PressableScale>
              );
            })}
          </Card>
        )}
        {list.hasNextPage ? (
          <Button
            label={t('notifications.loadMore')}
            variant="secondary"
            onPress={() => void list.fetchNextPage()}
            loading={list.isFetchingNextPage}
            testID="notifications-more"
          />
        ) : null}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  body: {
    width: '100%',
    maxWidth: t.layout.accountMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: t.layout.gutter,
    paddingVertical: t.spacing.lg,
    gap: t.spacing.md,
  },
  list: { gap: t.spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius.md,
  },
  icon: {
    width: t.layout.thumbSm,
    height: t.layout.thumbSm,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surfaceAlt,
  },
  iconUnread: { backgroundColor: t.colors.primarySoft },
  text: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  dot: {
    width: t.spacing.sm,
    height: t.spacing.sm,
    marginTop: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primaryBright,
  },
}));
