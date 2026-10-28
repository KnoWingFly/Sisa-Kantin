import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';

import { colors } from '@/theme';

type TabDef = {
  /** Route file name inside the role folder. */
  name: string;
  /** Header and tab label (already translated). */
  title: string;
};

/** Bottom tabs used by each role area. Labels only (no icon font dependency). */
export function RoleTabs({ tabs }: { tabs: TabDef[] }) {
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        // 12px keeps five labels (canteen) readable at 375px wide.
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        tabBarIconStyle: { display: 'none' },
        tabBarItemStyle: { paddingHorizontal: 0 },
        // Screens render their own <Title>, so the navigator header is hidden.
        headerShown: false,
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{ title: tab.title, tabBarAccessibilityLabel: tab.title }}
        />
      ))}
      <Tabs.Screen
        name="settings"
        options={{ title: t('nav.settings'), tabBarAccessibilityLabel: t('nav.settings') }}
      />
    </Tabs>
  );
}
