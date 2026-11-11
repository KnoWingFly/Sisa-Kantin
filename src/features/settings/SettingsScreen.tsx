import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Avatar,
  BottomSheet,
  Card,
  Screen,
  StatusChip,
  Toast,
} from '@/components';
import { FavoritesRow } from '@/features/bookmarks/FavoritesRow';
import { StudentPageHeader } from '@/features/student/StudentPageHeader';
import { useSession } from '@/features/auth/SessionProvider';
import { displayLogin } from '@/config/auth';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { isAppLanguage, SUPPORTED_LANGUAGES, type AppLanguage } from '@/i18n';
import { THEME_PREFERENCES, makeStyles, useTheme, useThemePreference, type ThemePreference } from '@/theme';

import { ChangePasswordSheet } from './ChangePasswordSheet';
import { OptionRow } from './OptionRow';
import { SettingsRow } from './SettingsRow';
import { useLanguageSetting } from './useLanguageSetting';

type Sheet = 'language' | 'theme' | 'password' | null;

/**
 * Body of Akun, shared by student, canteen and admin: profile, language and theme sheets, change
 * password, and sign out. Screens put it under their own header (the admin one is "Pengaturan
 * akun").
 */
export function AccountPanel() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const { session, profile, signOut } = useSession();
  const { preference, setPreference } = useThemePreference();
  const { changeLanguage, saving, saveError } = useLanguageSetting();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const language: AppLanguage = isAppLanguage(i18n.language) ? i18n.language : 'id';
  const languageLabels: Record<AppLanguage, string> = {
    id: t('settings.languageId'),
    en: t('settings.languageEn'),
  };
  const themeLabels: Record<ThemePreference, string> = {
    system: t('settings.themeSystem'),
    light: t('settings.themeLight'),
    dark: t('settings.themeDark'),
  };
  const email = session?.user.email ?? '';
  const identity = profile?.role === 'student' ? email : displayLogin(email);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <View style={styles.panel}>
      {toast ? <Toast message={toast} tone="success" onHide={() => setToast(null)} /> : null}

      {profile ? (
        <Card>
          <View style={styles.profile} testID="account-profile">
            <Avatar name={profile.display_name} size="lg" />
            <View style={styles.flex}>
              <View style={styles.nameRow}>
                <AppText variant="titleMd" numberOfLines={1} style={styles.name}>
                  {profile.display_name}
                </AppText>
                <StatusChip tone="success" label={t(`settings.roles.${profile.role}`)} />
              </View>
              {identity ? (
                <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
                  {identity}
                </AppText>
              ) : null}
            </View>
          </View>
        </Card>
      ) : null}

      {profile?.role === 'student' ? (
        <View style={styles.group}>
          <AppText variant="captionXs" color="textMuted" style={styles.groupLabel}>
            {t('bookmarks.sectionLabel')}
          </AppText>
          <Card padding="none">
            <FavoritesRow />
          </Card>
        </View>
      ) : null}

      <View style={styles.group}>
        <AppText variant="captionXs" color="textMuted" style={styles.groupLabel}>
          {t('settings.sectionPreferences')}
        </AppText>
        <Card padding="none">
          <SettingsRow
            icon="languages"
            label={t('settings.language')}
            value={languageLabels[language]}
            onPress={() => setSheet('language')}
            divider
            testID="row-language"
          />
          <SettingsRow
            icon="palette"
            label={t('settings.theme')}
            value={themeLabels[preference]}
            onPress={() => setSheet('theme')}
            divider
            testID="row-theme"
          />
          {profile?.role === 'student' ? (
            <SettingsRow
              icon="book-open"
              label={t('onboarding.viewGuide')}
              onPress={() =>
                router.push({ pathname: '/onboarding', params: { from: 'account' } })
              }
              divider
              testID="row-guide"
            />
          ) : null}
          <SettingsRow
            icon="lock"
            label={t('settings.changePassword')}
            onPress={() => setSheet('password')}
            testID="row-password"
          />
        </Card>
      </View>

      <View style={styles.group}>
        <AppText variant="captionXs" color="textMuted" style={styles.groupLabel}>
          {t('settings.sectionSession')}
        </AppText>
        <Card padding="none">
          <SettingsRow
            icon="log-out"
            label={signingOut ? t('common.loading') : t('auth.signOut')}
            onPress={() => void handleSignOut()}
            danger
            testID="sign-out"
          />
        </Card>
      </View>

      <BottomSheet
        visible={sheet === 'language'}
        title={t('settings.language')}
        onClose={() => setSheet(null)}
      >
        <View accessibilityRole="radiogroup" style={styles.options}>
          {SUPPORTED_LANGUAGES.map((value) => (
            <OptionRow
              key={value}
              label={languageLabels[value]}
              selected={value === language}
              onPress={() => {
                void changeLanguage(value);
                setSheet(null);
              }}
              testID={`language-${value}`}
            />
          ))}
        </View>
        {saving || saveError ? (
          <AppText variant="labelSm" color={saveError ? 'danger' : 'textMuted'}>
            {saveError ? t('settings.languageSaveError') : t('common.loading')}
          </AppText>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={sheet === 'theme'}
        title={t('settings.theme')}
        onClose={() => setSheet(null)}
      >
        <View accessibilityRole="radiogroup" style={styles.options}>
          {THEME_PREFERENCES.map((value) => (
            <OptionRow
              key={value}
              label={themeLabels[value]}
              selected={value === preference}
              onPress={() => {
                setPreference(value);
                setSheet(null);
              }}
              testID={`theme-${value}`}
            />
          ))}
        </View>
      </BottomSheet>

      <ChangePasswordSheet
        visible={sheet === 'password'}
        onClose={() => setSheet(null)}
        onChanged={() => setToast(t('settings.passwordChanged'))}
      />
    </View>
  );
}

/** Akun for every role: the shared panel under the safe area (no header band). */
export function SettingsScreen() {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { profile } = useSession();
  const { wide } = useBreakpoint();
  useDocumentTitle(t('settings.account'));

  if (profile?.role === 'student') {
    return (
      <Screen padded={false} safeTop={false} cap={theme.layout.accountMaxWidth}>
        <StudentPageHeader title={t('settings.account')} />
        <View style={styles.accountContent}>
          <AccountPanel />
          <View style={styles.bottomGap} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen width="narrow">
      {wide ? (
        <AppText variant="metricLg" role="heading" aria-level={1}>
          {t('settings.account')}
        </AppText>
      ) : null}
      <AccountPanel />
      <View style={styles.bottomGap} />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  accountContent: {
    width: '100%',
    maxWidth: t.layout.accountMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: t.layout.gutter,
    paddingTop: t.spacing.xl,
  },
  flex: { flex: 1, minWidth: 0 },
  body: { padding: t.layout.gutter },
  panel: { gap: t.spacing.lg },
  profile: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  name: { flexShrink: 1, fontWeight: t.type.bodyStrong.fontWeight },
  group: { gap: t.spacing.sm },
  groupLabel: { textTransform: 'uppercase', paddingHorizontal: t.spacing.sm },
  bottomGap: { height: t.spacing.xl },
  options: { gap: t.spacing.sm },
}));
