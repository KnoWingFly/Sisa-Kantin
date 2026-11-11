import { useTranslation } from 'react-i18next';

import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { isAppLanguage, SUPPORTED_LANGUAGES, type AppLanguage } from '@/i18n';

type LanguageToggleProps = {
  onChange: (language: AppLanguage) => void;
  disabled?: boolean;
  /** Show "ID" / "EN" (narrow places such as the sidebar). */
  short?: boolean;
  /** 'hero' sits on the gradient auth header: translucent track, white selected pill. */
  tone?: 'default' | 'hero';
};

/** Segmented control for id/en. Each option is a radio button for screen readers. */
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
    <SegmentedControl
      label={t('settings.language')}
      value={current}
      onChange={onChange}
      disabled={disabled}
      options={SUPPORTED_LANGUAGES.map((language) => ({
        value: language,
        label: labels[language],
        shortLabel: short ? shortLabels[language] : undefined,
        testID: `language-${language}`,
      }))}
      tone={tone}
    />
  );
}
