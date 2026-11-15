import { useTranslation } from 'react-i18next';

import { JellyRadio } from '@/components/ui/JellyRadio';
import { isAppLanguage, SUPPORTED_LANGUAGES, type AppLanguage } from '@/i18n';

type LanguageToggleProps = {
  onChange: (language: AppLanguage) => void;
  disabled?: boolean;
  /** Show "ID" / "EN" (narrow places such as the sidebar). */
  short?: boolean;
  /** 'hero' sits on the gradient auth header: translucent chip, white chosen pill. */
  tone?: 'default' | 'hero';
};

/**
 * Jelly radio group for id/en. Each option is a radio button for screen readers; the visible text
 * can shorten to ID / EN while the accessible name stays the full language name.
 */
export function LanguageToggle({
  onChange,
  disabled = false,
  short = false,
  tone = 'default',
}: LanguageToggleProps) {
  const { t, i18n } = useTranslation();
  const current = isAppLanguage(i18n.language) ? i18n.language : 'id';
  const labels: Record<AppLanguage, string> = {
    id: t('settings.languageId'),
    en: t('settings.languageEn'),
  };
  const shortLabels: Record<AppLanguage, string> = {
    id: t('settings.languageIdShort'),
    en: t('settings.languageEnShort'),
  };
  return (
    <JellyRadio
      label={t('settings.language')}
      options={SUPPORTED_LANGUAGES.map((language) => ({
        value: language,
        label: short ? shortLabels[language] : labels[language],
        accessibilityLabel: labels[language],
        testID: `language-${language}`,
      }))}
      value={current}
      onChange={onChange}
      disabled={disabled}
      tone={tone}
    />
  );
}
