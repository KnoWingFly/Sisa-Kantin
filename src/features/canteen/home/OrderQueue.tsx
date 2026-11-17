import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Card,
  EmptyState,
  ErrorState,
  FadeRise,
  FadeSwap,
  Icon,
  PhotoThumb,
  SegmentedControl,
  Skeleton,
  StatusChip,
  type IconName,
} from '@/components';
import { formatRupiah, formatTime } from '@/lib/format';
import { makeStyles } from '@/theme';

import type { CanteenOrder } from '../api';
import { effectiveStatus, STATUS_TONE, timeAgo } from '../orderView';
import type { CanteenQueues } from './homeData';
import { minutesUntil, URGENT_MINUTES } from './homeData';

type QueueTab = 'waiting' | 'done';

type OrderQueueProps = {
  queues: CanteenQueues;
  nowMs: number;
  pending: boolean;
  error: boolean;
  errorMessage?: string;
  onRetry: () => void;
};

/**
 * The working queue: waiting orders first, then everything that reached a final state today.
 * Rows keep the photo, the portion count and the pickup deadline so they can be matched against
 * the physical tray, and the deadline turns urgent instead of relying on colour alone.
 */
export function OrderQueue({
  queues,
  nowMs,
  pending,
  error,
  errorMessage,
  onRetry,
}: OrderQueueProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [tab, setTab] = useState<QueueTab>('waiting');
  const shown = tab === 'waiting' ? queues.waiting : queues.doneToday;

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <AppText variant="titleLg" role="heading" aria-level={2}>
          {t('canteen.queue.title')}
        </AppText>
        <AppText variant="labelSm" color="textMuted">
          {tab === 'waiting' ? t('canteen.queue.subtitleWaiting') : t('canteen.queue.subtitleDone')}
        </AppText>
      </View>

      <View style={styles.segment}>
        <SegmentedControl<QueueTab>
          label={t('canteen.queue.filterLabel')}
          value={tab}
          onChange={setTab}
          options={[
            {
              value: 'waiting',
              label: t('canteen.queue.tabWaiting', { count: queues.waiting.length }),
            },
            {
              value: 'done',
              label: t('canteen.queue.tabDone', { count: queues.doneToday.length }),
            },
          ]}
        />
      </View>

      {error ? (
        <Card>
          <ErrorState message={errorMessage} onRetry={onRetry} />
        </Card>
      ) : pending ? (
        <View style={styles.list} aria-hidden>
          <Skeleton height={84} radius="md" />
          <Skeleton height={84} radius="md" />
          <Skeleton height={84} radius="md" />
        </View>
      ) : shown.length === 0 ? (
        <Card>
          <EmptyState
            icon={tab === 'waiting' ? 'circle-check' : 'history'}
            title={
              tab === 'waiting'
                ? t('canteen.queue.waitingEmptyTitle')
                : t('canteen.queue.doneEmptyTitle')
            }
            message={
              tab === 'waiting'
                ? t('canteen.queue.waitingEmptyMessage')
                : t('canteen.queue.doneEmptyMessage')
            }
            action={
              tab === 'waiting'
                ? {
                    label: t('canteen.queue.emptyAction'),
                    onPress: () => router.push('/canteen/listing/new'),
                  }
                : undefined
            }
            testID={`canteen-queue-empty-${tab}`}
          />
        </Card>
      ) : (
        <View testID="incoming-orders">
          <FadeSwap swapKey={tab} style={styles.list}>
            {shown.map((order, index) => (
              <FadeRise key={order.id} index={index}>
                <OrderRow order={order} nowMs={nowMs} done={tab === 'done'} />
              </FadeRise>
            ))}
          </FadeSwap>
        </View>
      )}
    </View>
  );
}

function OrderRow({ order, nowMs, done }: { order: CanteenOrder; nowMs: number; done: boolean }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const status = effectiveStatus(order, nowMs);
  const total = order.quantity * order.unit_discount_price;
  const minutes = minutesUntil(order.listings.pickup_deadline, nowMs);
  const urgent = !done && minutes <= URGENT_MINUTES;
  const icon: IconName = urgent
    ? 'clock-alert'
    : !done
      ? 'clock'
      : status === 'picked_up'
        ? 'circle-check'
        : status === 'cancelled'
          ? 'circle-x'
          : 'clock-alert';
  const lineTone = urgent
    ? 'urgency'
    : !done
      ? 'textMuted'
      : status === 'picked_up'
        ? 'success'
        : status === 'cancelled'
          ? 'danger'
          : 'textMuted';

  const line = done
    ? status === 'picked_up' && order.picked_up_at
      ? t('canteen.queue.pickedAt', {
          time: formatTime(order.picked_up_at, i18n.language),
        })
      : status === 'expired'
        ? t('canteen.queue.expiredAt', {
            time: formatTime(order.listings.pickup_deadline, i18n.language),
          })
        : t('canteen.queue.incomingAt', { ago: timeAgo(t, order.created_at, nowMs) })
    : t('canteen.queue.pickupBefore', {
        time: formatTime(order.listings.pickup_deadline, i18n.language),
      });

  const left =
    minutes < 1
      ? t('canteen.queue.lessThanMinute')
      : minutes < 60
        ? t('canteen.queue.minutesLeft', { count: minutes })
        : t('canteen.queue.hoursLeft', { count: Math.floor(minutes / 60) });

  return (
    <Card testID={`order-${order.id}`} style={urgent ? styles.urgentCard : undefined}>
      <View style={styles.row}>
        <PhotoThumb path={order.listings.photo_path} label={order.listings.title} variant="thumb" />
        <View style={styles.body}>
          <View style={styles.top}>
            <AppText variant="labelMd" numberOfLines={2} style={styles.title}>
              {order.listings.title}
            </AppText>
            <StatusChip label={t(`canteen.orderStatus.${status}`)} tone={STATUS_TONE[status]} />
          </View>
          <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
            {t('canteen.queue.portionPrice', {
              count: order.quantity,
              amount: formatRupiah(total),
            })}
          </AppText>
          <View style={styles.deadline}>
            <Icon name={icon} size="xs" color={lineTone} />
            <AppText
              variant="captionXs"
              color={lineTone}
              numberOfLines={1}
              style={styles.deadlineText}
            >
              {line}
            </AppText>
            {done ? null : (
              <AppText variant="captionXs" color={lineTone} numberOfLines={1} style={styles.left}>
                {left}
              </AppText>
            )}
          </View>
        </View>
      </View>
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  section: { gap: t.spacing.md },
  head: { gap: t.spacing.xs / 2 },
  segment: { width: '100%', maxWidth: t.layout.columnWidth },
  list: { gap: t.spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  body: { flex: 1, minWidth: 0, gap: t.spacing.xs },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
  title: { flex: 1, minWidth: 0 },
  deadline: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  deadlineText: { flexShrink: 1 },
  left: { marginLeft: 'auto', paddingLeft: t.spacing.xs },
  urgentCard: {
    borderLeftWidth: t.layout.canteenUrgentEdge,
    borderLeftColor: t.colors.urgency,
  },
}));
