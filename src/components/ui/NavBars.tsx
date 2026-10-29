import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Wordmark } from './Wordmark';

export type NavIcons = Record<string, IconName>;

type NavProps = BottomTabBarProps & {
  icons: NavIcons;
  /** Hidden route name -> nav item that stays active while it is open. */
  parents?: Record<string, string>;
};

function useNavItems({
  state,
  descriptors,
  emitter,
  navigateToTab,
  icons,
  parents = {},
}: NavProps) {
  const current = state.routes[state.index]?.name ?? '';
  const active = parents[current] ?? current;
  // Only routes with an icon are nav items; hidden routes (details, forms) are skipped.
  return state.routes
    .filter((route) => route.name in icons)
    .map((route) => {
      const options = descriptors[route.key]?.options;
      const label = typeof options?.title === 'string' ? options.title : route.name;
      const focused = route.name === active;
      const onPress = () => {
        const event = emitter.emit({
          type: 'tabPress',
          target: route.key,
          canPreventDefault: true,
        });
        if (route.name !== current && !event.defaultPrevented) navigateToTab(route.key);
      };
      return { key: route.key, name: route.name, label, focused, onPress };
    });
}

/** Phone and tablet: bottom bar, icon above label, active item as a primarySoft pill. */
export function TabBar(props: NavProps) {
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const items = useNavItems(props);
  return (
    <View
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, theme.spacing.xs) }]}
      role="tablist"
    >
      {items.map((item) => (
        <PressableScale
          key={item.key}
          containerStyle={styles.barItemWrap}
          accessibilityRole="tab"
          accessibilityLabel={item.label}
          accessibilityState={{ selected: item.focused }}
          onPress={item.onPress}
          style={styles.barItem}
          testID={`tab-${item.name}`}
        >
          <View style={[styles.pill, item.focused ? styles.pillActive : null]}>
            <Icon
              name={props.icons[item.name] ?? 'circle-alert'}
              color={item.focused ? 'primary' : 'textMuted'}
            />
          </View>
          <AppText
            variant="micro"
            color={item.focused ? 'primary' : 'textMuted'}
            numberOfLines={1}
            style={styles.barLabel}
          >
            {item.label}
          </AppText>
        </PressableScale>
      ))}
    </View>
  );
}

/** Desktop: 240px sidebar with the wordmark, nav items and settings controls at the bottom. */
export function Sidebar({ footer, ...props }: NavProps & { footer?: ReactNode }) {
  const styles = useStyles();
  const items = useNavItems(props);
  return (
    <View style={styles.sidebar}>
      <View style={styles.brand}>
        <Wordmark />
      </View>
      <ScrollView contentContainerStyle={styles.sideList} role="tablist">
        {items.map((item) => (
          <PressableScale
            key={item.key}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: item.focused }}
            onPress={item.onPress}
            style={({ pressed }) => [
              styles.sideItem,
              item.focused ? styles.sideItemActive : pressed ? styles.sideItemPressed : null,
            ]}
            testID={`tab-${item.name}`}
          >
            <View style={styles.sideIcon}>
              <Icon
                name={props.icons[item.name] ?? 'circle-alert'}
                color={item.focused ? 'primary' : 'textMuted'}
              />
            </View>
            <AppText variant="label" color={item.focused ? 'primary' : 'text'} numberOfLines={1}>
              {item.label}
            </AppText>
          </PressableScale>
        ))}
      </ScrollView>
      {footer ? <View style={styles.sideFooter}>{footer}</View> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  bar: {
    flexDirection: 'row',
    backgroundColor: t.colors.surface,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
    paddingTop: t.spacing.xs,
    paddingHorizontal: t.spacing.xs,
  },
  barItemWrap: { flex: 1, minWidth: 0 },
  // Padding keeps the keyboard focus ring inside the bar so it is never clipped.
  barItem: {
    alignItems: 'center',
    gap: t.spacing.xs / 2,
    paddingVertical: t.spacing.xs,
    marginHorizontal: t.spacing.xs / 2,
    minHeight: t.layout.minTouchTarget,
    borderRadius: t.radius.md,
  },
  pill: {
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.xs / 2,
    borderRadius: t.radius.pill,
  },
  pillActive: { backgroundColor: t.colors.primarySoft },
  barLabel: { textTransform: 'none', letterSpacing: 0 },
  sidebar: {
    width: t.layout.sidebarWidth,
    backgroundColor: t.colors.surface,
    borderRightWidth: t.layout.hairline,
    borderRightColor: t.colors.border,
    paddingVertical: t.spacing.xl,
  },
  brand: { paddingHorizontal: t.spacing.xl, paddingBottom: t.spacing.xl },
  sideList: { gap: t.spacing.xs, paddingHorizontal: t.spacing.md, paddingVertical: t.spacing.xs },
  sideItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: t.layout.minTouchTarget,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
  },
  sideIcon: { width: t.layout.iconSize, alignItems: 'center' },
  sideItemActive: { backgroundColor: t.colors.primarySoft },
  sideItemPressed: { backgroundColor: t.colors.surfaceAlt },
  sideFooter: {
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.lg,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
  },
}));
