import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, CountUp, FloatingSummaryCard, Icon, PopOnChange, Skeleton } from '@/components';
import { formatCount, formatTime } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import type { CanteenQueues } from './homeData';
import { minutesUntil, URGENT_MINUTES } from './homeData';
import { LiveDot } from './LiveDot';

type LiveBoardCardProps = {
  queues: CanteenQueues;
  nowMs: number;
  /** Orders are still loading for the first time. */
  pending: boolean;
  /** The order query failed; show the failure instead of false zeros. */
  error: boolean;
};

/**
 * The screen's one floating card: what needs a hand right now. The headline counts orders (not
 * portions), the rail compares them with everything handled today, and the three figures below
 * keep portions and orders apart.
 */
export function LiveBoardCard({ queues, nowMs, pending, error }: LiveBoardCardProps) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const count = (value: number | undefined) => formatCount(value ?? 0, i18n.language);

  const nearest = queues.waiting[0];
  const minutes = nearest ? minutesUntil(nearest.listings.pickup_deadline, nowMs) : 0;
  const urgent = nearest !== undefined && minutes <= URGENT_MINUTES;
  const handled = queues.doneToday.length;
  const total = queues.waiting.length + handled;
  // Whole percent, at least 1% for either side that has orders, so no segment vanishes.
  const handledShare =
    total === 0 || handled === 0
      ? 0
      : Math.min(99, Math.max(1, Math.floor((handled / total) * 100)));

  return (
    <FloatingSummaryCard testID="canteen-live-board">
      <View style={styles.top}>
        <View style={styles.headline}>
          <View style={styles.kicker}>
            <LiveDot />
            <AppText variant="micro" color="textMuted">
              {t('canteen.live.kicker')}
            </AppText>
          </View>
          {error ? (
            <View style={styles.nearest}>
              <Icon name="circle-alert" size="sm" color="dangerText" />
              <AppText
                variant="labelMd"
                color="dangerText"
                numberOfLines={2}
                style={styles.nearestText}
              >
                {t('canteen.live.unavailable')}
              </AppText>
            </View>
          ) : (
            <>
              {pending ? (
                <Skeleton height={40} width={96} />
              ) : (
                <PopOnChange
                  trigger={queues.waiting.length}
                  from={theme.motion.pulseScale}
                  active={queues.waiting.length > 0}
                >
                  <View style={styles.numberRow}>
                    <CountUp
                      value={queues.waiting.length}
                      format={count}
                      variant="metricXl"
                      color={urgent ? 'urgency' : 'primaryText'}
                    />
                    <AppText variant="labelMd" color="textMuted">
                      {t('canteen.live.waiting')}
                    </AppText>
                  </View>
                </PopOnChange>
              )}
              <View style={styles.nearest}>
                {!pending && nearest ? (
                  <Icon
                    name={urgent ? 'clock-alert' : 'clock'}
                    size="xs"
                    color={urgent ? 'urgency' : 'textMuted'}
                  />
                ) : null}
                <AppText
                  variant="labelSm"
                  color={pending ? 'textMuted' : urgent ? 'urgency' : 'textMuted'}
                  numberOfLines={2}
                  style={styles.nearestText}
                >
                  {pending
                    ? t('common.loading')
                    : nearest
                      ? urgent
                        ? t('canteen.live.nearestSoon', {
                            count: minutes,
                            time: formatTime(nearest.listings.pickup_deadline, i18n.language),
                          })
                        : t('canteen.live.nearest', {
                            time: formatTime(nearest.listings.pickup_deadline, i18n.language),
                          })
                      : t('canteen.live.allClear')}
                </AppText>
              </View>
            </>
          )}
        </View>
        <View style={styles.tile}>
          <Icon name="hand-platter" size="xl" color="primaryText" />
        </View>
      </View>

      {error ? null : (
        <>
          <View
            style={styles.rail}
            accessible={!pending}
            accessibilityRole="progressbar"
            accessibilityLabel={t('canteen.live.progressA11y', {
              waiting: queues.waiting.length,
              handled,
            })}
            aria-hidden={pending}
          >
            {pending ? null : (
              <>
                {handled > 0 ? (
                  <View style={[styles.railHandled, { width: `${handledShare}%` }]} />
                ) : null}
                {queues.waiting.length > 0 ? (
                  <View style={[styles.railWaiting, { width: `${100 - handledShare}%` }]} />
                ) : null}
              </>
            )}
          </View>
          {pending ? null : (
            <View style={styles.legend}>
              <View style={styles.legendItem}>
                <View style={[styles.dot, styles.dotWaiting]} />
                <AppText variant="captionXs" color="primaryText">
                  {t('canteen.live.waitingLegend', { count: queues.waiting.length })}
                </AppText>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.dot, styles.dotHandled]} />
                <AppText variant="captionXs" color="success">
                  {t('canteen.live.handledLegend', { count: handled })}
                </AppText>
              </View>
            </View>
          )}

          <View style={styles.figures}>
            <Figure
              label={t('canteen.live.waitingPortions')}
              value={`${count(queues.waitingPortions)} ${t('canteen.summary.unitPortion')}`}
              pending={pending}
            />
            <View style={styles.divider} />
            <Figure
              label={t('canteen.live.handledToday')}
              value={`${count(handled)} ${t('canteen.live.ordersUnit')}`}
              pending={pending}
            />
            <View style={styles.divider} />
            <Figure
              label={t('canteen.live.ordersToday')}
              value={`${count(queues.ordersToday.length)} ${t('canteen.live.ordersUnit')}`}
              pending={pending}
            />
          </View>
        </>
      )}
    </FloatingSummaryCard>
  );
}

function Figure({ label, value, pending }: { label: string; value: string; pending: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.figure}>
      <AppText variant="captionXs" color="textMuted" numberOfLines={2}>
        {label}
      </AppText>
      {pending ? (
        <Skeleton height={20} width={48} />
      ) : (
        <AppText variant="labelMd" numberOfLines={1} style={styles.figureValue}>
          {value}
        </AppText>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  headline: { flex: 1, minWidth: 0, gap: t.spacing.xs },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  numberRow: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.sm },
  nearest: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  nearestText: { flex: 1, minWidth: 0 },
  tile: {
    width: t.layout.quickActionIcon + t.spacing.md,
    height: t.layout.quickActionIcon + t.spacing.md,
    borderRadius: t.radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  rail: {
    height: t.layout.progressHeight,
    borderRadius: t.radius.pill,
    overflow: 'hidden',
    backgroundColor: t.colors.stockTrack,
  },
  railHandled: { height: '100%', backgroundColor: t.colors.success },
  railWaiting: { height: '100%', backgroundColor: t.colors.primaryBright },
  legend: { flexDirection: 'row', justifyContent: 'space-between', gap: t.spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  dot: { width: t.spacing.sm, height: t.spacing.sm, borderRadius: t.radius.pill },
  dotWaiting: { backgroundColor: t.colors.primaryBright },
  dotHandled: { backgroundColor: t.colors.success },
  figures: { flexDirection: 'row', alignItems: 'stretch', gap: t.spacing.md },
  figure: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  figureValue: { fontVariant: ['tabular-nums'] },
  divider: {
    width: t.layout.hairline,
    backgroundColor: t.colors.border,
    marginVertical: t.spacing.xs / 2,
  },
}));
