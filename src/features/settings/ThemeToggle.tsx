import { useTranslation } from 'react-i18next';

import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { THEME_PREFERENCES, useThemePreference, type ThemePreference } from '@/theme';

const ICONS = { system: 'monitor', light: 'sun', dark: 'moon' } as const;

/** System / Light / Dark, saved on this device. */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const { preference, setPreference } = useThemePreference();
  const labels: Record<ThemePreference, string> = {
    system: t('settings.themeSystem'),
    light: t('settings.themeLight'),
    dark: t('settings.themeDark'),
  };
  return (
    <SegmentedControl
      label={t('settings.theme')}
      value={preference}
      onChange={setPreference}
      // Compact (sidebar): icons only on screen; the names stay for screen readers.
      iconOnly={compact}
      options={THEME_PREFERENCES.map((value) => ({
        value,
        label: labels[value],
        icon: ICONS[value],
        testID: `theme-${value}`,
      }))}
    />
  );
}
