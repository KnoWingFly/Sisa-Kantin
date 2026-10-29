import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, Card, Icon, Screen, ScreenHeader } from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { makeStyles } from '@/theme';

import { LanguageToggle } from './LanguageToggle';
import { ThemeToggle } from './ThemeToggle';
import { useLanguageSetting } from './useLanguageSetting';

export function SettingsScreen() {
  const { t } = useTranslation();
  const styles = useStyles();
  const { profile, signOut } = useSession();
  const { changeLanguage, saving, saveError } = useLanguageSetting();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <Screen width="form">
      <ScreenHeader title={t('settings.title')} />

      {profile ? (
        <Card>
          <View style={styles.profile}>
            <View style={styles.avatar}>
              <Icon name="user" color="primary" />
            </View>
            <View style={styles.profileText}>
              <AppText variant="title3" numberOfLines={2}>
                {profile.display_name}
              </AppText>
              <AppText variant="caption" color="textMuted">
                {t('settings.roleValue', { role: t(`settings.roles.${profile.role}`) })}
              </AppText>
            </View>
          </View>
        </Card>
      ) : null}

      <Card>
        <AppText variant="title3" role="heading" aria-level={2}>
          {t('settings.language')}
        </AppText>
        <LanguageToggle onChange={(language) => void changeLanguage(language)} disabled={saving} />
        {saveError ? (
          <AppText variant="caption" color="danger" role="alert">
            {t('settings.languageSaveError')}
          </AppText>
        ) : null}
      </Card>

      <Card>
        <AppText variant="title3" role="heading" aria-level={2}>
          {t('settings.theme')}
        </AppText>
        <ThemeToggle />
      </Card>

      <Button
        label={t('auth.signOut')}
        variant="ghost"
        icon="log-out"
        onPress={() => void handleSignOut()}
        loading={signingOut}
        testID="sign-out"
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  profile: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  avatar: {
    width: t.layout.thumbSize,
    height: t.layout.thumbSize,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  profileText: { flex: 1, gap: t.spacing.xs },
}));
