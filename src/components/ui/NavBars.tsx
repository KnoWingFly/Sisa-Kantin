import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { makeStyles, useTheme, webBlur } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PopOnChange } from './PopOnChange';
import { PressableScale } from './PressableScale';
import { SelectionFill } from './SelectionFill';
import { easeOut, useMotionEnabled } from './useMotion';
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

/**
 * Floating bottom dock (Pasar Pagi): a translucent rounded bar inset from the screen edge with one
 * primary capsule that slides behind the active item. Labels and tab semantics are unchanged.
 */
export function BottomBar(props: NavProps) {
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const motionEnabled = useMotionEnabled();
  const items = useNavItems(props);
  // Six equal tabs (canteen) need the compact label size and a wider dock.
  const dense = items.length > 5;
  const [dockWidth, setDockWidth] = useState(0);
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.focused),
  );
  const pad = theme.spacing.xs;
  const step = dockWidth > 0 ? (dockWidth - pad * 2) / Math.max(1, items.length) : 0;
  const capsuleWidth = Math.max(0, step - theme.spacing.sm);
  const travel = useSharedValue(0);
  const placed = useRef(false);

  useEffect(() => {
    if (step <= 0) return;
    const target = pad + activeIndex * step + theme.spacing.xs;
    // First placement and reduced motion snap; later tab changes slide.
    if (!placed.current || !motionEnabled) {
      travel.set(target);
      placed.current = true;
      return;
    }
    travel.set(withTiming(target, { duration: theme.motion.slow, easing: easeOut }));
  }, [activeIndex, motionEnabled, pad, step, theme.motion.slow, theme.spacing.xs, travel]);

  const capsule = useAnimatedStyle(() => ({ transform: [{ translateX: travel.get() }] }));

  const onLayout = (event: LayoutChangeEvent) => setDockWidth(event.nativeEvent.layout.width);

  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, theme.spacing.xs) }]}>
      <View
        style={[styles.dock, dense ? styles.dockDense : null]}
        role="tablist"
        onLayout={onLayout}
      >
        {step > 0 ? (
          <Animated.View
            pointerEvents="none"
            aria-hidden
            style={[styles.capsule, { width: capsuleWidth }, capsule]}
          />
        ) : null}
        {items.map((item) => (
          <PressableScale
            key={item.key}
            containerStyle={styles.itemWrap}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: item.focused }}
            onPress={item.onPress}
            style={styles.item}
            testID={`tab-${item.name}`}
          >
            {/* The icon settles in when its tab becomes active (not on first render). */}
            <PopOnChange
              trigger={item.focused}
              active={item.focused}
              from={theme.motion.navSettleFrom}
            >
              <Icon
                name={props.icons[item.name] ?? 'circle-alert'}
                size="xl"
                color={item.focused ? 'onPrimary' : 'textMuted'}
              />
            </PopOnChange>
            <AppText
              variant={dense ? 'captionXs' : 'labelSm'}
              color={item.focused ? 'onPrimary' : 'textMuted'}
              numberOfLines={1}
              style={item.focused ? styles.activeLabel : null}
            >
              {item.label}
            </AppText>
          </PressableScale>
        ))}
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
          <SidebarNavItem key={item.key} item={item} />
        ))}
      </ScrollView>
      {footer ? <View style={styles.sideFooter}>{footer}</View> : null}
    </View>
  );
}

/** One sidebar row: the active soft pill, plus a hover tint on web for the other rows. */
function SidebarNavItem({ item }: { item: SideItem }) {
  const styles = useStyles();
  const [hovered, setHovered] = useState(false);
  return (
    <PressableScale
      accessibilityRole="tab"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: item.focused }}
      onPress={item.onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.sideItem,
        !item.focused && (pressed || hovered) ? styles.sideItemPressed : null,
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
  container: {
    backgroundColor: t.colors.bg,
    paddingHorizontal: t.layout.gutter,
    paddingTop: t.spacing.xs,
  },
  dock: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: t.spacing.xs,
    borderRadius: t.radius.xl,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.dockBorder,
    backgroundColor: t.colors.dock,
    ...t.dockShadow,
    ...webBlur('dock'),
  },
  dockDense: { maxWidth: 560 },
  capsule: {
    position: 'absolute',
    top: t.spacing.xs,
    left: 0,
    height: t.layout.minTouchTarget + t.spacing.sm,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.primary,
  },
  itemWrap: { flex: 1, minWidth: 0, zIndex: 1 },
  // Padding keeps the keyboard focus ring inside the bar so it is never clipped.
  item: {
    height: t.layout.minTouchTarget + t.spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.xs / 2,
    paddingHorizontal: t.spacing.xs / 2,
    borderRadius: t.radius.lg,
  },
  activeLabel: { fontWeight: t.type.bodyStrong.fontWeight },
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
