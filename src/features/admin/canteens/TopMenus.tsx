import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText } from '@/components';
import { formatCount } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import { GrowBar } from './GrowBar';

type Item = { name: string; portions: number };

/** Ranked menu rows with a proportional share bar and the picked-up portions. */
export function TopMenus({ items }: { items: readonly Item[] }) {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const most = Math.max(0, ...items.map((item) => item.portions));

  if (items.length === 0) {
    return (
      <AppText color="textMuted" style={styles.empty}>
        {t('admin.detail.topItemsEmpty')}
      </AppText>
    );
  }

  return (
    <View style={styles.list}>
      {items.map((item, index) => (
        <View key={item.name} style={styles.row}>
          <AppText variant="labelMd" color="textMuted" style={styles.rank}>
            {index + 1}
          </AppText>
          <View style={styles.body}>
            <View style={styles.line}>
              <AppText variant="bodyStrong" numberOfLines={1} style={styles.name}>
                {item.name}
              </AppText>
              <AppText variant="labelMd" color="success" style={styles.portions}>
                {formatCount(item.portions, i18n.language)}
              </AppText>
            </View>
            <GrowBar
              fraction={most > 0 ? item.portions / most : 0}
              index={index}
              height={theme.layout.adminShareBarHeight}
            />
          </View>
        </View>
      ))}
      <AppText variant="labelSm" color="textMuted" style={styles.foot}>
        {t('admin.detail.topItemsHint')}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  list: { marginTop: t.spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.md,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
  },
  rank: { width: t.spacing.xl, fontVariant: ['tabular-nums'] },
  body: { flex: 1, minWidth: 0, gap: t.spacing.sm },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.md },
  name: { flex: 1, minWidth: 0 },
  portions: { fontVariant: ['tabular-nums'] },
  empty: { paddingVertical: t.spacing.xl },
  foot: { marginTop: t.spacing.sm },
}));
