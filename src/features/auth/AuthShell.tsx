import { LinearGradient } from 'expo-linear-gradient';
import type { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Icon, Screen } from '@/components';
import { LanguageToggle } from '@/features/settings/LanguageToggle';
import { setAppLanguage } from '@/i18n';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { makeStyles, useTheme } from '@/theme';

type AuthShellProps = PropsWithChildren<{ title: string; subtitle?: string }>;

/**
 * Masuk and Daftar frame, shared by every role (DESIGN.md section 11): a gradient top with the
 * brand mark, wordmark and tagline, and a rounded sheet that carries the form. Capped to the auth
 * column width on wide screens.
 */
export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { wide } = useBreakpoint();
  const split = wide;
  useDocumentTitle(title);
  const brand = (
    <>
      <View style={styles.badgeOuter} accessible accessibilityLabel={t('common.brand')}>
        <View style={styles.badgeInner}>
          <Icon name="leaf" size="xl" color="primary" />
        </View>
      </View>
      <AppText variant="metricLg" color="onHero" align="center" style={styles.brand}>
        {t('common.brand')}
      </AppText>
      <AppText variant="labelMd" color="onHeroMuted" align="center">
        {t('auth.tagline')}
      </AppText>
    </>
  );
  const form = (
    <>
      <View style={styles.heading}>
        <AppText variant="titleLg" role="heading" aria-level={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="labelMd" color="textMuted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {children}
      <LanguageToggle onChange={(language) => void setAppLanguage(language)} />
    </>
  );
  if (split) {
    // Desktop: brand panel on the left, the form on the right.
    return (
      <Screen padded={false} safeTop={false} contain={false}>
        <View style={styles.splitRow}>
          <LinearGradient
            colors={[theme.colors.heroFrom, theme.colors.heroTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.splitBrand}
          >
            {brand}
          </LinearGradient>
          <View style={styles.splitForm}>
            <View style={styles.splitFormColumn}>{form}</View>
          </View>
        </View>
      </Screen>
    );
  }
  return (
    <Screen padded={false} safeTop={false}>
      <View style={styles.page}>
        <View style={styles.column}>
          <LinearGradient
            colors={[theme.colors.heroFrom, theme.colors.heroTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={[styles.top, { paddingTop: insets.top + theme.spacing.xxxl }]}
          >
            {brand}
          </LinearGradient>
          <View style={styles.sheet}>
            <View style={styles.sheetInner}>{form}</View>
          </View>
        </View>
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  splitRow: { flexGrow: 1, flexDirection: 'row', minHeight: '100%', width: '100%' },
  splitBrand: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.xs,
    padding: t.spacing.xxxl,
  },
  splitForm: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: t.spacing.xxxl,
    backgroundColor: t.colors.bg,
  },
  splitFormColumn: { width: '100%', maxWidth: t.layout.authFormWidth, gap: t.spacing.lg },
  page: { flexGrow: 1, width: '100%', alignItems: 'center', backgroundColor: t.colors.bg },
  column: { flexGrow: 1, width: '100%' },
  top: {
    width: '100%',
    alignItems: 'center',
    gap: t.spacing.xs,
    paddingBottom: t.spacing.huge,
    paddingHorizontal: t.layout.gutter,
  },
  badgeOuter: {
    width: t.layout.authBadge,
    height: t.layout.authBadge,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.scrim,
    marginBottom: t.spacing.sm,
  },
  badgeInner: {
    width: t.layout.authBadge - t.spacing.md,
    height: t.layout.authBadge - t.spacing.md,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.onHero,
  },
  brand: { fontWeight: t.type.metricXl.fontWeight },
  sheet: {
    flexGrow: 1,
    width: '100%',
    marginTop: -t.spacing.xl,
    padding: t.layout.gutter,
    paddingTop: t.spacing.xxl,
    paddingBottom: t.spacing.xxxl,
    backgroundColor: t.colors.surface,
    borderTopLeftRadius: t.radius.sheet,
    borderTopRightRadius: t.radius.sheet,
    alignItems: 'center',
  },
  sheetInner: {
    width: '100%',
    maxWidth: t.layout.maxAuthWidth,
    gap: t.spacing.lg,
  },
  heading: { gap: t.spacing.xs },
}));
