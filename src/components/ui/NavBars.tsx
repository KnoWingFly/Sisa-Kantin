import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fabShadow, makeStyles, useTheme, webBlur } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PopOnChange } from './PopOnChange';
import { PressableScale } from './PressableScale';
import { SelectionFill } from './SelectionFill';
import { Wordmark } from './Wordmark';

export type NavIcons = Record<string, IconName>;

type NavProps = BottomTabBarProps & {
  icons: NavIcons;
  /** Hidden route name -> nav item that stays active while it is open. */
  parents?: Record<string, string>;
  /** Route name shown as the raised circular center button (canteen "Kode"). */
  fab?: string;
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

/**
 * Bottom bar: icon above label. Active item = soft pill behind the icon, bold primary label (never an
 * outline box). The `fab` route is a raised circle in the center. Translucent dock with blur on web.
 */
export function BottomBar(props: NavProps) {
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const items = useNavItems(props);
  // Six equal tabs (canteen) need the compact label size and less side padding to fit at 360px.
  const dense = items.length > 5;
  return (
    <View style={styles.barContainer}>
      <View
        style={[
          styles.bar,
          dense ? styles.barDense : null,
          { paddingBottom: Math.max(insets.bottom, theme.spacing.xs) },
        ]}
        role="tablist"
      >
        {items.map((item) => {
          const isFab = item.name === props.fab;
          return (
            <PressableScale
              key={item.key}
              containerStyle={styles.itemWrap}
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: item.focused }}
              onPress={item.onPress}
              style={[styles.item, dense ? styles.itemDense : null]}
              testID={`tab-${item.name}`}
            >
              {isFab ? (
                <View style={styles.fab}>
                  <Icon
                    name={props.icons[item.name] ?? 'circle-alert'}
                    size="xl"
                    color="onPrimary"
                  />
                </View>
              ) : (
                // The icon settles in when its tab becomes active (not on first render).
                <PopOnChange
                  trigger={item.focused}
                  active={item.focused}
                  from={theme.motion.navSettleFrom}
                >
                  <Icon
                    name={props.icons[item.name] ?? 'circle-alert'}
                    size="xl"
                    color={item.focused ? 'primaryText' : 'textMuted'}
                  />
                </PopOnChange>
              )}
              <AppText
                variant={dense ? 'captionXs' : 'labelSm'}
                color={item.focused || isFab ? 'primaryText' : 'textMuted'}
                numberOfLines={1}
                style={[item.focused ? styles.activeLabel : null, isFab ? styles.fabLabel : null]}
              >
                {item.label}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

/** @deprecated Older name of BottomBar. */
export const TabBar = BottomBar;

export type SideItem = {
  key: string;
  label: string;
  icon: IconName;
  focused: boolean;
  onPress: () => void;
  testID?: string;
};

/** Sidebar, 240px: wordmark, nav items (active = soft pill) and a footer (account chip). */
export function SidebarView({
  items,
  footer,
  brandCaption,
}: {
  items: SideItem[];
  footer?: ReactNode;
  brandCaption?: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.sidebar}>
      <View style={styles.brand}>
        <Wordmark />
        {brandCaption ? (
          <AppText variant="labelSm" color="textMuted" style={styles.brandCaption}>
            {brandCaption}
          </AppText>
        ) : null}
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
              !item.focused && pressed ? styles.sideItemPressed : null,
            ]}
            testID={item.testID}
          >
            {/* The active soft pill fades between items instead of jumping. */}
            <SelectionFill active={item.focused} style={styles.sideItemActive} />
            <Icon name={item.icon} color={item.focused ? 'primaryText' : 'textMuted'} />
            <AppText
              variant="bodyMedium"
              color={item.focused ? 'primaryText' : 'text'}
              style={item.focused ? styles.activeLabel : null}
              numberOfLines={1}
            >
              {item.label}
            </AppText>
          </PressableScale>
        ))}
      </ScrollView>
      {footer ? <View style={styles.sideFooter}>{footer}</View> : null}
    </View>
  );
}

/** Admin sidebar built from the tabs navigator state. */
export function Sidebar({
  footer,
  brandCaption,
  ...props
}: NavProps & { footer?: ReactNode; brandCaption?: string }) {
  const items = useNavItems(props).map((item) => ({
    key: item.key,
    label: item.label,
    icon: props.icons[item.name] ?? ('circle-alert' as IconName),
    focused: item.focused,
    onPress: item.onPress,
    testID: `tab-${item.name}`,
  }));
  return <SidebarView items={items} footer={footer} brandCaption={brandCaption} />;
}

const useStyles = makeStyles((t) => ({
  barContainer: {
    backgroundColor: t.colors.bg,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: t.colors.dock,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.dockBorder,
    borderTopLeftRadius: t.radius.sheet,
    borderTopRightRadius: t.radius.sheet,
    paddingTop: t.spacing.xs,
    paddingHorizontal: t.spacing.md,
    ...t.barShadow,
    ...webBlur('dock'),
  },
  barDense: { paddingHorizontal: t.spacing.xs },
  itemWrap: { flex: 1, minWidth: 0 },
  itemDense: { marginHorizontal: 0 },
  // Padding keeps the keyboard focus ring inside the bar so it is never clipped.
  item: {
    alignItems: 'center',
    gap: t.spacing.xs / 2,
    paddingVertical: t.spacing.xs,
    marginHorizontal: t.spacing.xs / 2,
    minHeight: t.layout.minTouchTarget,
    borderRadius: t.radius.button,
  },
  activeLabel: { fontWeight: t.type.bodyStrong.fontWeight },
  fab: {
    width: t.layout.fabSize,
    height: t.layout.fabSize,
    marginTop: -t.layout.fabRaise,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primary,
    boxShadow: fabShadow[t.scheme],
  },
  fabLabel: { marginTop: t.spacing.xs / 2, fontWeight: t.type.bodyStrong.fontWeight },
  sidebar: {
    width: t.layout.sidebarWidth,
    backgroundColor: t.colors.surface,
    borderRightWidth: t.layout.hairline,
    borderRightColor: t.colors.border,
    paddingVertical: t.spacing.lg,
  },
  brand: { paddingHorizontal: t.spacing.xl, paddingBottom: t.spacing.xl },
  // Lines the caption up under the wordmark text (mark width + gap).
  brandCaption: { marginTop: -t.spacing.xs, marginLeft: t.spacing.xxl + t.spacing.sm },
  sideList: { gap: t.spacing.xs, paddingHorizontal: t.spacing.md },
  sideItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: t.layout.minTouchTarget,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.pill,
  },
  sideItemActive: { backgroundColor: t.colors.primarySoft, borderRadius: t.radius.pill },
  sideItemPressed: { backgroundColor: t.colors.surfaceAlt },
  sideFooter: { paddingHorizontal: t.spacing.md },
}));
