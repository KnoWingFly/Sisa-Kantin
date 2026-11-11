import { LinearGradient } from 'expo-linear-gradient';
import type { PropsWithChildren, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, FadeRise, FloatingSummaryCard, Icon, Screen, Wordmark } from '@/components';
import { LanguageToggle } from '@/features/settings/LanguageToggle';
import { setAppLanguage } from '@/i18n';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { makeStyles, useTheme } from '@/theme';

import { AuthArt } from './AuthArt';
import { SwapRise } from './AuthMotion';

type AuthShellProps = PropsWithChildren<{
  title: string;
  subtitle?: string;
  /** Masuk / Daftar switch, rendered under the heading on the combined auth screen. */
  switcher?: ReactNode;
}>;

/**
 * Masuk and Daftar frame, shared by every role and every auth screen (DESIGN.md section 11).
 * Under 1024px: a navy-to-blue hero with the wordmark, language pill, tagline and plate art, then
 * one floating form card overlapping it. From 1024px: a 44/56 split, with the brand panel on the
 * left and a 440px form card on the right. The same frame carries password reset and confirmation
 * screens without a switcher.
 */
export function AuthShell({ title, subtitle, switcher, children }: AuthShellProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { breakpoint } = useBreakpoint();
  const split = breakpoint === 'desktop';
  useDocumentTitle(title);

  const points: { icon: 'search' | 'clock' | 'ticket'; label: string }[] = [
    { icon: 'search', label: t('auth.panelPointFind') },
    { icon: 'clock', label: t('auth.panelPointReserve') },
    { icon: 'ticket', label: t('auth.panelPointPickup') },
  ];

  const brandRow = (
    <View style={styles.brandRow}>
      <Wordmark onHero />
      <View style={styles.language}>
        <LanguageToggle onChange={(language) => void setAppLanguage(language)} short tone="hero" />
      </View>
    </View>
  );

  const form = (
    <>
      <View style={styles.heading}>
        <SwapRise swapKey={title}>
          <AppText aria-level={1} role="heading" variant="metricLg">
            {title}
          </AppText>
        </SwapRise>
        {subtitle ? (
          <SwapRise delayMs={theme.motion.authCopyStaggerMs} swapKey={subtitle}>
            <AppText color="textMuted" variant="labelMd">
              {subtitle}
            </AppText>
          </SwapRise>
        ) : null}
      </View>
      {switcher ? <View style={styles.switcher}>{switcher}</View> : null}
      <View style={styles.body}>{children}</View>
    </>
  );

  if (split) {
    return (
      <Screen contain={false} padded={false} safeTop={false}>
        <View style={styles.splitRow}>
          <LinearGradient
            colors={[theme.colors.heroFrom, theme.colors.heroTo]}
            end={{ x: 1, y: 1 }}
            start={{ x: 0, y: 0 }}
            style={styles.splitBrand}
          >
            <AuthArt reactionKey={language} style={styles.splitArt} />
            {brandRow}
            <FadeRise index={0} style={styles.splitCopy}>
              <SwapRise swapKey={language}>
                <AppText color="onHero" variant="metricXl">
                  {t('auth.tagline')}
                </AppText>
              </SwapRise>
              <SwapRise delayMs={theme.motion.authCopyStaggerMs} swapKey={language}>
                <AppText color="onHeroMuted" style={styles.lead} variant="body">
                  {t('auth.panelBody')}
                </AppText>
              </SwapRise>
              <View style={styles.points}>
                {points.map((point, index) => (
                  <SwapRise
                    delayMs={theme.motion.authCopyStaggerMs * (2 + index)}
                    key={point.icon}
                    swapKey={language}
                  >
                    <View style={styles.point}>
                      <View style={styles.pointIcon}>
                        <Icon color="onHero" name={point.icon} size="md" />
                      </View>
                      <AppText color="onHeroMuted" style={styles.pointLabel} variant="labelMd">
                        {point.label}
                      </AppText>
                    </View>
                  </SwapRise>
                ))}
              </View>
            </FadeRise>
          </LinearGradient>
          <View style={styles.splitForm}>
            <FloatingSummaryCard style={[styles.card, styles.splitCard]}>
              {form}
            </FloatingSummaryCard>
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen contain={false} padded={false} safeTop={false}>
      <View style={styles.page}>
        <LinearGradient
          colors={[theme.colors.heroFrom, theme.colors.heroTo]}
          end={{ x: 0, y: 1 }}
          start={{ x: 0, y: 0 }}
          style={[styles.hero, { paddingTop: insets.top + theme.spacing.lg }]}
        >
          <AuthArt reactionKey={language} style={styles.heroArt} />
          {brandRow}
          <FadeRise index={0} style={styles.heroCopy}>
            <SwapRise swapKey={language}>
              <AppText color="onHero" variant="metricLg">
                {t('auth.tagline')}
              </AppText>
            </SwapRise>
            <SwapRise delayMs={theme.motion.authCopyStaggerMs} swapKey={language}>
              <AppText color="onHeroMuted" style={styles.lead} variant="body">
                {t('auth.panelBody')}
              </AppText>
            </SwapRise>
          </FadeRise>
        </LinearGradient>
        <FadeRise index={1} style={styles.cardRow}>
          <FloatingSummaryCard style={styles.card}>{form}</FloatingSummaryCard>
        </FadeRise>
        <View style={{ height: insets.bottom + theme.spacing.xxl }} />
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  // Phone and tablet: hero over the form card.
  page: {
    flexGrow: 1,
    width: '100%',
    backgroundColor: t.colors.bg,
  },
  hero: {
    position: 'relative',
    overflow: 'hidden',
    width: '100%',
    paddingHorizontal: t.layout.gutter,
    paddingBottom: t.spacing.huge,
  },
  heroArt: {
    position: 'absolute',
    right: -t.layout.authArtBleed,
    top: -t.spacing.sm,
    width: t.layout.authHeroArtSize,
    height: t.layout.authHeroArtSize,
    zIndex: 1,
  },
  brandRow: {
    position: 'relative',
    zIndex: 3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.md,
  },
  language: { width: t.layout.authLanguageWidth },
  heroCopy: {
    position: 'relative',
    zIndex: 2,
    maxWidth: t.layout.authHeroCopyWidth,
    marginTop: t.spacing.xxl,
    gap: t.spacing.sm,
  },
  lead: { maxWidth: t.layout.authPanelCopyWidth },
  cardRow: {
    width: '100%',
    alignItems: 'center',
    marginTop: -t.spacing.xxl,
    paddingHorizontal: t.layout.gutter,
    zIndex: 2,
  },
  card: {
    width: '100%',
    maxWidth: t.layout.authCardWidth,
    gap: t.spacing.xl,
    padding: t.spacing.xl,
  },

  // Desktop: 44/56 brand panel and form pane.
  splitRow: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: '100%',
    width: '100%',
  },
  splitBrand: {
    flex: t.layout.authBrandShare,
    position: 'relative',
    overflow: 'hidden',
    padding: t.spacing.xxxl,
  },
  splitArt: {
    position: 'absolute',
    right: -t.layout.authArtBleed,
    bottom: -t.spacing.huge,
    width: t.layout.authPanelArtSize,
    height: t.layout.authPanelArtSize,
    zIndex: 1,
  },
  splitCopy: {
    position: 'relative',
    zIndex: 2,
    maxWidth: t.layout.authPanelCopyWidth,
    marginTop: 'auto',
    marginBottom: 'auto',
    gap: t.spacing.sm,
  },
  points: { marginTop: t.spacing.xxl, gap: t.spacing.md },
  point: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  pointIcon: {
    width: t.layout.chipHeight,
    height: t.layout.chipHeight,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.heroTile,
  },
  pointLabel: { flex: 1 },
  splitForm: {
    flex: t.layout.authFormShare,
    alignItems: 'center',
    justifyContent: 'center',
    padding: t.spacing.xxxl,
    backgroundColor: t.colors.bg,
  },
  splitCard: { gap: t.spacing.xl, padding: t.spacing.xxl },

  heading: { gap: t.spacing.xs },
  switcher: { width: '100%' },
  body: { width: '100%' },
}));
