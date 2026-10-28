import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { isAppLanguage, SUPPORTED_LANGUAGES, type AppLanguage } from '@/i18n';
import { colors, layout, radius, spacing, typography } from '@/theme';

type LanguageToggleProps = {
  onChange: (language: AppLanguage) => void;
  disabled?: boolean;
};

/** Segmented control for id/en. Each option is a radio button for screen readers. */
export function LanguageToggle({ onChange, disabled = false }: LanguageToggleProps) {
  const { t, i18n } = useTranslation();
  const current = isAppLanguage(i18n.language) ? i18n.language : 'id';
  const labels: Record<AppLanguage, string> = {
    id: t('settings.languageId'),
    en: t('settings.languageEn'),
  };

  return (
    <View
      style={styles.row}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('settings.language')}
    >
      {SUPPORTED_LANGUAGES.map((language) => {
        const selected = language === current;
        return (
          <Pressable
            key={language}
            accessibilityRole="radio"
            accessibilityLabel={labels[language]}
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={() => {
              if (!selected) onChange(language);
            }}
            style={[styles.option, selected && styles.optionSelected]}
            testID={`language-${language}`}
          >
            <Text style={[styles.label, selected && styles.labelSelected]}>{labels[language]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  option: {
    flex: 1,
    minHeight: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  optionSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  label: { ...typography.label, color: colors.text },
  labelSelected: { color: colors.onPrimary },
});
