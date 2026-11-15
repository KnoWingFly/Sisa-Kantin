import { View } from 'react-native';

import {
  AppText,
  FadeRise,
  Icon,
  PressableScale,
  SelectionFill,
  type IconName,
} from '@/components';
import { makeStyles } from '@/theme';

export type AccountIndexItem = {
  key: string;
  label: string;
  icon: IconName;
};

type AccountIndexProps = {
  items: readonly AccountIndexItem[];
  active: string;
  onSelect: (key: string) => void;
  /** Screen-reader name for the group. */
  label: string;
};

/**
 * The 240px section index of Akun on tablet and desktop. The active row keeps a soft primary fill
 * that fades with SelectionFill, so switching sections reads as one quiet movement rather than a
 * hard repaint. Tabs, because it switches the pane beside it without leaving the page.
 */
export function AccountIndex({ items, active, onSelect, label }: AccountIndexProps) {
  const styles = useStyles();
  return (
    <View style={styles.card} accessibilityRole="tablist" accessibilityLabel={label}>
      {items.map((item, index) => {
        const selected = item.key === active;
        return (
          <FadeRise key={item.key} index={index}>
            <PressableScale
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected }}
              onPress={() => {
                if (!selected) onSelect(item.key);
              }}
              style={styles.item}
              testID={`account-tab-${item.key}`}
            >
              <SelectionFill active={selected} style={styles.fill} />
              <Icon
                name={item.icon}
                size="md"
                color={selected ? 'primaryText' : 'textMuted'}
              />
              <AppText
                variant={selected ? 'bodyStrong' : 'bodyMedium'}
                color={selected ? 'primaryText' : 'textMuted'}
                numberOfLines={1}
                style={styles.label}
              >
                {item.label}
              </AppText>
              {selected ? <View style={styles.dot} aria-hidden /> : null}
            </PressableScale>
          </FadeRise>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    width: '100%',
    padding: t.spacing.sm,
    gap: t.spacing.xs / 2,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surface,
    ...t.elevation,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: t.layout.minTouchTarget,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius.button,
  },
  fill: { borderRadius: t.radius.button, backgroundColor: t.colors.primarySoft },
  label: { flex: 1, minWidth: 0 },
  dot: {
    width: t.spacing.sm - t.spacing.xs,
    height: t.spacing.sm - t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primary,
  },
}));
