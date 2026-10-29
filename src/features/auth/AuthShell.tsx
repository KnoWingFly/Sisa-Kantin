import type { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Card, HeroCard, Screen, Wordmark } from '@/components';
import { setAppLanguage } from '@/i18n';
import { LanguageToggle } from '@/features/settings/LanguageToggle';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { makeStyles } from '@/theme';

type AuthShellProps = PropsWithChildren<{ title: string; subtitle: string }>;

/**
 * Sign-in and sign-up frame (DESIGN.md section 11): one card with a hero-gradient header
 * (wordmark and tagline), centred on wide screens, full width on phones.
 */
export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  useDocumentTitle(title);
  return (
    <Screen width="auth">
      <Card padding="none" style={styles.card}>
        <HeroCard style={styles.hero}>
          <Wordmark onHero />
          <AppText variant="title2" color="onHero">
            {t('auth.tagline')}
          </AppText>
        </HeroCard>
        <View style={styles.body}>
          <View style={styles.heading}>
            <AppText variant="title1" role="heading" aria-level={1}>
              {title}
            </AppText>
            <AppText color="textMuted">{subtitle}</AppText>
          </View>
          {children}
        </View>
      </Card>
      <LanguageToggle onChange={(language) => void setAppLanguage(language)} />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  card: { gap: 0, overflow: 'hidden' },
  hero: { borderRadius: 0, gap: t.spacing.md },
  body: { gap: t.spacing.lg, padding: t.spacing.xl },
  heading: { gap: t.spacing.xs },
}));
