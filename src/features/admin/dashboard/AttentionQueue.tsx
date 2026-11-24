import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, FadeRise, Icon, PressableScale } from '@/components';
import { formatDateTime } from '@/lib/format';
import { makeStyles } from '@/theme';

import type { AttentionItem, Reason } from './attention';

type AttentionQueueProps = {
  /** Already sorted most urgent first. */
  items: readonly AttentionItem[];
  onOpen: (canteenId: string) => void;
};

/**
 * The action queue: one row per canteen that needs a decision, with the reason in plain words and
 * the next step (open the canteen, where reactivating and resetting the login live). Nothing is
 * flagged from a threshold the RPC does not return.
 */
export function AttentionQueue({ items, onOpen }: AttentionQueueProps) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();

  if (items.length === 0) {
    return (
      <View style={styles.calm}>
        <Icon name="circle-check" size="lg" color="success" />
        <AppText variant="bodyMedium" color="success" align="center">
          {t('admin.dashboard.allGood')}
        </AppText>
        <AppText variant="labelSm" color="textMuted" align="center">
          {t('admin.dashboard.allGoodSub')}
        </AppText>
      </View>
    );
  }

  const copy = (
    item: AttentionItem,
  ): { title: string; sub: string; icon: 'circle-minus' | 'user-x' | 'triangle-alert' } => {
    const { row, reason } = item;
    if (reason === 'reasonInactive') {
      return {
        title: t('admin.dashboard.inactiveTitle', { name: row.canteen_name }),
        sub: t('admin.dashboard.inactiveSub'),
        icon: 'circle-minus',
      };
    }
    if (reason === 'reasonNeverSignedIn') {
      return {
        title: t('admin.dashboard.neverSignedInTitle', { name: row.canteen_name }),
        sub: t('admin.dashboard.neverSignedInSub'),
        icon: 'user-x',
      };
    }
    return {
      title: t('admin.dashboard.noActivityTitle', { name: row.canteen_name }),
      sub: row.last_activity_at
        ? t('admin.dashboard.noActivitySub', {
            when: formatDateTime(row.last_activity_at, i18n.language),
          })
        : t('admin.dashboard.neverActiveSub'),
      icon: 'triangle-alert',
    };
  };

  const tone = (reason: Reason) => (reason === 'reasonInactive' ? 'neutral' : 'urgent');

  return (
    <View style={styles.list}>
      {items.map((item, index) => {
        const text = copy(item);
        const neutral = tone(item.reason) === 'neutral';
        return (
          <FadeRise key={item.row.canteen_id} index={index}>
            <PressableScale
              accessibilityRole="link"
              accessibilityLabel={t('admin.dashboard.openCanteenA11y', {
                name: item.row.canteen_name,
              })}
              onPress={() => onOpen(item.row.canteen_id)}
              style={[styles.item, neutral ? styles.itemNeutral : styles.itemUrgent]}
            >
              <View style={[styles.tile, neutral ? styles.tileNeutral : styles.tileUrgent]}>
                <Icon name={text.icon} size="sm" color={neutral ? 'textMuted' : 'urgency'} />
              </View>
              <View style={styles.body}>
                <AppText variant="bodyStrong" style={styles.title}>
                  {text.title}
                </AppText>
                <AppText variant="labelSm" color="textMuted">
                  {text.sub}
                </AppText>
                <View style={styles.action}>
                  <AppText variant="labelMd" color={neutral ? 'primaryText' : 'urgency'}>
                    {t('admin.dashboard.openCanteen')}
                  </AppText>
                  <Icon name="arrow-right" size="xs" color={neutral ? 'primaryText' : 'urgency'} />
                </View>
              </View>
            </PressableScale>
          </FadeRise>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  list: { gap: t.spacing.sm },
  calm: {
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingVertical: t.spacing.xxl,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.lg,
    borderWidth: t.layout.hairline,
    borderStyle: 'dashed',
    borderColor: t.colors.borderInput,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.md,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    borderWidth: t.layout.hairline,
  },
  itemUrgent: {
    backgroundColor: t.colors.urgencySoft,
    borderColor: t.colors.urgencyBorder,
  },
  itemNeutral: {
    backgroundColor: t.colors.surface,
    borderColor: t.colors.border,
  },
  tile: {
    width: t.layout.iconTile,
    height: t.layout.iconTile,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileUrgent: { backgroundColor: t.colors.surface },
  tileNeutral: { backgroundColor: t.colors.surfaceAlt },
  body: { flex: 1, minWidth: 0, gap: t.spacing.xs },
  title: { lineHeight: t.type.bodyStrong.lineHeight },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    marginTop: t.spacing.xs,
    minHeight: t.layout.minTouchTarget - t.spacing.md,
  },
}));
