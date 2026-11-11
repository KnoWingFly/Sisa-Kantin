import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { useBreakpoint } from '@/lib/useBreakpoint';
import { useTheme } from '@/theme';

import { AccountChip } from './AccountChip';
import { BottomBar, Sidebar, type NavIcons } from './ui/NavBars';
import type { IconName } from './ui/Icon';

type TabDef = {
  /** Route file name inside the layout folder. */
  name: string;
  /** Tab label and web document title (already translated). */
  title: string;
  icon: IconName;
};

/** A route inside the tabs that has no nav item; `parent` stays highlighted while it is open. */
type HiddenDef = { name: string; title: string; parent: string };

type AppTabsProps = {
  tabs: TabDef[];
  hidden?: HiddenDef[];
  /** 'admin' swaps the bottom bar for a 240px sidebar from 1024px up; 'column' is always a bottom bar. */
  mode?: 'column' | 'admin';
};

/**
 * Role navigation (DESIGN.md section 8). Student and canteen: bottom bar on phones and tablets; on
 * desktop the RoleShell of their layout shows the sidebar and this renders no bar. Admin: sidebar
 * from 1024px, bottom bar below. The web document title follows the
 * focused tab.
 */
export function AppTabs({ tabs, hidden = [], mode = 'column' }: AppTabsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { breakpoint } = useBreakpoint();
  const desktop = breakpoint === 'desktop';
  const sidebar = mode === 'admin' && desktop;
  const icons: NavIcons = Object.fromEntries(tabs.map((tab) => [tab.name, tab.icon] as const));
  const parents = Object.fromEntries(hidden.map((route) => [route.name, route.parent]));
  const titles = Object.fromEntries([...tabs, ...hidden].map((r) => [r.name, r.title] as const));
  return (
    <Tabs
      tabBar={(props) =>
        sidebar ? (
          <Sidebar
            {...props}
            icons={icons}
            parents={parents}
            brandCaption={t('admin.portal')}
            footer={<AdminChip />}
          />
        ) : desktop ? null : (
          <BottomBar {...props} icons={icons} parents={parents} />
        )
      }
      backBehavior="history"
      screenOptions={{
        tabBarPosition: sidebar ? 'left' : 'bottom',
        // Screens render their own header, so the navigator header is hidden.
        headerShown: false,
        // The bottom dock floats on the screen background; no stock bar surface or top edge.
        tabBarStyle: {
          backgroundColor: theme.colors.bg,
          borderTopWidth: 0,
          elevation: 0,
        },
        sceneStyle: { backgroundColor: theme.colors.bg },
      }}
      screenListeners={({ route }) => ({
        focus: () => {
          const title = titles[route.name];
          if (Platform.OS === 'web' && typeof document !== 'undefined' && title) {
            document.title = t('common.documentTitle', { title, brand: t('common.brand') });
          }
        },
      })}
    >
      {tabs.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.title }} />
      ))}
      {hidden.map((route) => (
        <Tabs.Screen key={route.name} name={route.name} options={{ title: route.title }} />
      ))}
    </Tabs>
  );
}

/** Admin identity at the bottom of the sidebar. */
const AdminChip = AccountChip;
