import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Sidebar, TabBar, type NavIcons } from '@/components/ui/NavBars';
import type { IconName } from '@/components/ui/Icon';
import { LanguageToggle } from '@/features/settings/LanguageToggle';
import { ThemeToggle } from '@/features/settings/ThemeToggle';
import { useLanguageSetting } from '@/features/settings/useLanguageSetting';
import { makeStyles, useTheme } from '@/theme';

type TabDef = {
  /** Route file name inside the role folder. */
  name: string;
  /** Tab label and web document title (already translated). */
  title: string;
  icon: IconName;
};

/** A route inside the tabs that has no nav item; `parent` stays highlighted while it is open. */
type HiddenDef = { name: string; title: string; parent: string };

/**
 * Role navigation: bottom tab bar under 1024px, left sidebar at 1024px and up (DESIGN.md
 * section 8). Detail and form routes live inside the tabs as hidden routes, so the bar or sidebar
 * stays visible on every signed-in screen.
 */
export function RoleTabs({ tabs, hidden = [] }: { tabs: TabDef[]; hidden?: HiddenDef[] }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= theme.layout.wideBreakpoint;
  const icons: NavIcons = Object.fromEntries([
    ...tabs.map((tab) => [tab.name, tab.icon] as const),
    ['settings', 'settings'] as const,
  ]);
  const parents = Object.fromEntries(hidden.map((route) => [route.name, route.parent]));
  return (
    <Tabs
      tabBar={(props) =>
        wide ? (
          <Sidebar {...props} icons={icons} parents={parents} footer={<SidebarSettings />} />
        ) : (
          <TabBar {...props} icons={icons} parents={parents} />
        )
      }
      backBehavior="history"
      screenOptions={{
        tabBarPosition: wide ? 'left' : 'bottom',
        // Screens render their own header, so the navigator header is hidden.
        headerShown: false,
        sceneStyle: { backgroundColor: theme.colors.bg },
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.title }} />
      ))}
      <Tabs.Screen name="settings" options={{ title: t('nav.settings') }} />
      {hidden.map((route) => (
        <Tabs.Screen key={route.name} name={route.name} options={{ title: route.title }} />
      ))}
    </Tabs>
  );
}

/** Language and theme at the bottom of the desktop sidebar. */
function SidebarSettings() {
  const { t } = useTranslation();
  const styles = useStyles();
  const { changeLanguage, saving, saveError } = useLanguageSetting();
  return (
    <View style={styles.settings}>
      <AppText variant="micro" color="textMuted">
        {t('settings.language')}
      </AppText>
      <LanguageToggle
        onChange={(language) => void changeLanguage(language)}
        disabled={saving}
        short
      />
      {saveError ? (
        <AppText variant="caption" color="danger" role="alert">
          {t('settings.languageSaveError')}
        </AppText>
      ) : null}
      <AppText variant="micro" color="textMuted">
        {t('settings.theme')}
      </AppText>
      <ThemeToggle compact />
    </View>
  );
}

const useStyles = makeStyles((t) => ({ settings: { gap: t.spacing.sm } }));
