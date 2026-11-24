import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { AppText, FadeRise } from '@/components';
import { formatCount, formatRupiah } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import type { TopMenu } from '../api';

/**
 * The five most-picked menus of the last 30 days as two ruled columns (one on narrow screens).
 * Ranking only: the rows are not links, because a menu has no admin detail page.
 */
export function FavoriteMenus({ menus }: { menus: readonly TopMenu[] }) {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { width } = useWindowDimensions();
  const wide = width >= theme.layout.wideBreakpoint;
  const half = Math.ceil(menus.length / 2);
  const columns = wide ? [menus.slice(0, half), menus.slice(half)] : [menus];

  return (
    <View style={[styles.columns, wide ? styles.columnsWide : null]}>
      {columns.map((column, columnIndex) => (
        <View key={columnIndex} style={styles.column}>
          {column.map((menu, index) => {
            const rank = columnIndex === 0 ? index + 1 : half + index + 1;
            const portions = formatCount(menu.portions, i18n.language);
            return (
              <FadeRise key={menu.menu_item_id} index={index}>
                <View
                  accessible
                  accessibilityLabel={t('admin.sales.topA11y', {
                    rank,
                    name: menu.name,
                    canteen: menu.canteen,
                    portions,
                    revenue: formatRupiah(menu.revenue),
                  })}
                  style={styles.item}
                >
                  <AppText variant="labelSm" color="textMuted" style={styles.rank}>
                    {String(rank).padStart(2, '0')}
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
                    <AppText variant="bodyStrong" style={styles.portions}>
                      {portions}
                    </AppText>
                    <AppText variant="captionXs" color="textMuted">
                      {t('admin.dashboard.portionsUnit')}
                    </AppText>
                  </View>
                </View>
              </FadeRise>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  columns: { gap: t.spacing.lg },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { flex: 1, minWidth: 0 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.xs,
    paddingVertical: t.spacing.md,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
  },
  rank: { width: t.spacing.xl, fontVariant: ['tabular-nums'] },
  flex: { flex: 1, minWidth: 0 },
  end: { alignItems: 'flex-end' },
  portions: { fontVariant: ['tabular-nums'] },
}));
