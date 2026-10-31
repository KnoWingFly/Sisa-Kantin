import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Card, EmptyState } from '@/components';
import { formatCount, formatRupiah } from '@/lib/format';
import { makeStyles } from '@/theme';

import type { TopMenu } from './api';

const MIN_BAR_PERCENT = 2;

/** Ranked menus with proportional bars (share of portions). Counts only picked-up orders. */
export function TopMenusCard({ menus, limit }: { menus: readonly TopMenu[]; limit?: number }) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const shown = limit ? menus.slice(0, limit) : menus;
  const most = Math.max(1, ...shown.map((m) => m.portions));
  return (
    <Card padding="xl">
      {shown.length === 0 ? (
        <EmptyState title={t('admin.sales.topEmpty')} icon="utensils" />
      ) : (
        <View style={styles.list}>
          {shown.map((menu, index) => (
            <View
              key={menu.menu_item_id}
              style={styles.item}
              accessible
              accessibilityLabel={t('admin.sales.topA11y', {
                rank: index + 1,
                name: menu.name,
                canteen: menu.canteen,
                portions: menu.portions,
                revenue: formatRupiah(menu.revenue),
              })}
            >
              <View style={styles.row}>
                <AppText variant="labelMd" color="textMuted" style={styles.rank}>
                  {index + 1}
                </AppText>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {menu.name}
                  </AppText>
                  <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
                    {menu.canteen}
                  </AppText>
                </View>
                <View style={styles.end}>
                  <AppText variant="bodyStrong">
                    {t('admin.sales.portions', {
                      count: menu.portions,
                      value: formatCount(menu.portions, i18n.language),
                    })}
                  </AppText>
                  <AppText variant="labelSm" color="textMuted">
                    {t('admin.sales.share', {
                      revenue: formatRupiah(menu.revenue),
                      percent: Math.round(menu.share * 100),
                    })}
                  </AppText>
                  {menu.logged_portions !== undefined && menu.rescued_portions !== undefined ? (
                    <AppText variant="labelSm" color="textMuted">
                      {t('admin.sales.split', {
                        logged: formatCount(menu.logged_portions, i18n.language),
                        rescued: formatCount(menu.rescued_portions, i18n.language),
                      })}
                    </AppText>
                  ) : null}
                </View>
              </View>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    { width: `${Math.max(MIN_BAR_PERCENT, (menu.portions / most) * 100)}%` },
                  ]}
                />
              </View>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  list: { gap: t.spacing.lg },
  item: { gap: t.spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  rank: { minWidth: t.spacing.lg, fontVariant: ['tabular-nums'] },
  flex: { flex: 1, minWidth: 0 },
  end: { alignItems: 'flex-end' },
  track: {
    height: t.layout.salesBar,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: t.radius.pill, backgroundColor: t.colors.primaryBright },
}));
