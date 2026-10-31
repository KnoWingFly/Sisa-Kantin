import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, Icon } from '@/components';
import { takeAuthHash } from '@/config/web';
import { makeStyles } from '@/theme';

import { AuthShell } from './AuthShell';

/**
 * Landing page of the sign-up confirmation link. The account is confirmed by Supabase before the
 * redirect; this page only says so and asks the user to go back to the app (on the phone) or sign
 * in here. It does not keep the session from the link: the user signs in normally.
 */
export function EmailConfirmedScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const [failed] = useState(() => takeAuthHash().error !== null);
  return (
    <AuthShell
      title={failed ? t('auth.confirmed.failedTitle') : t('auth.confirmed.title')}
      subtitle={failed ? t('auth.confirmed.failedSubtitle') : t('auth.confirmed.subtitle')}
    >
      <View style={styles.body}>
        <View style={[styles.icon, failed ? styles.iconFailed : null]}>
          <Icon
            name={failed ? 'circle-x' : 'circle-check'}
            size="xl"
            color={failed ? 'dangerText' : 'success'}
          />
        </View>
        <AppText align="center" testID="confirmed-message">
          {failed ? t('auth.confirmed.failedMessage') : t('auth.confirmed.message')}
        </AppText>
        <Button
          label={failed ? t('auth.toSignUpShort') : t('auth.confirmed.signIn')}
          onPress={() => router.replace(failed ? '/sign-up' : '/sign-in')}
          block
          testID="confirmed-continue"
        />
      </View>
    </AuthShell>
  );
}

const useStyles = makeStyles((t) => ({
  body: { gap: t.spacing.lg, alignItems: 'center' },
  icon: {
    width: t.layout.fabSize,
    height: t.layout.fabSize,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.successSoft,
  },
  iconFailed: { backgroundColor: t.colors.dangerSoft },
}));
