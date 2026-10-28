import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Screen, Title } from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { saveLanguagePreference } from '@/features/profile/api';
import { setAppLanguage, type AppLanguage } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';

import { LanguageToggle } from './LanguageToggle';

export function SettingsScreen() {
  const { t } = useTranslation();
  const { profile, signOut } = useSession();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function changeLanguage(language: AppLanguage) {
    setSaveError(false);
    await setAppLanguage(language);
    if (!profile) return;
    setSaving(true);
    try {
      await saveLanguagePreference(profile.id, language);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <Screen>
      <Title>{t('settings.title')}</Title>

      <View style={styles.section}>
        <Text style={styles.sectionTitle} role="heading" aria-level={2}>
          {t('settings.language')}
        </Text>
        <LanguageToggle onChange={(language) => void changeLanguage(language)} disabled={saving} />
        {saveError ? (
          <Text style={styles.error} role="alert">
            {t('settings.languageSaveError')}
          </Text>
        ) : null}
      </View>

      {profile ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle} role="heading" aria-level={2}>
            {t('settings.account')}
          </Text>
          <Text style={styles.body}>{profile.display_name}</Text>
          <Text style={styles.muted}>
            {t('settings.roleValue', { role: t(`settings.roles.${profile.role}`) })}
          </Text>
        </View>
      ) : null}

      <Button
        label={t('auth.signOut')}
        variant="secondary"
        onPress={() => void handleSignOut()}
        loading={signingOut}
        testID="sign-out"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: { ...typography.heading, color: colors.text },
  body: { ...typography.body, color: colors.text },
  muted: { ...typography.body, color: colors.textMuted },
  error: { ...typography.caption, color: colors.danger },
});
