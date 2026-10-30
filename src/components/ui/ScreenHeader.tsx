import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBreakpoint } from '@/lib/useBreakpoint';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  /** Small line above the title (a date, the campus). */
  eyebrow?: string;
  /** Shows a back button (pushed screens). */
  back?: boolean;
  /** Right-side content, e.g. an IconButton tone="hero", an Avatar or a chip. */
  action?: ReactNode;
  /** Extra content under the title (search field, chips) on the gradient. */
  children?: ReactNode;
  /** Leaves room at the bottom so a FloatingSummaryCard can overlap the header (marginTop negative). */
  overlap?: boolean;
  /** Also sets the browser tab title (default true). */
  documentTitle?: boolean;
  /** Include the top safe-area inset in the band (default true; false inside a padded Screen). */
  safeTop?: boolean;
  /**
   * 'band' (default): edge-to-edge gradient with rounded bottom corners.
   * 'card': an inset rounded gradient card with the screen margin around it (canteen Beranda, Menu).
   */
  variant?: 'band' | 'card';
};

/**
 * Gradient header band (navy to blue in both themes) with rounded bottom corners, safe-area aware.
 * Use it edge to edge: put it in `<Screen padded={false} safeTop={false}>`.
 */
export function ScreenHeader({
  title,
  subtitle,
  eyebrow,
  back = false,
  action,
  children,
  overlap = false,
  documentTitle = true,
  safeTop = true,
  variant = 'band',
}: ScreenHeaderProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { wide } = useBreakpoint();
  useDocumentTitle(documentTitle ? title : undefined);
  const content = (
    <>
      <View style={styles.row}>
        {back ? (
          <IconButton
            icon="arrow-left"
            tone="hero"
            accessibilityLabel={t('common.back')}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
        ) : null}
        <View style={styles.text}>
          {eyebrow ? (
            <AppText variant="labelSm" color="onHeroMuted">
              {eyebrow}
            </AppText>
          ) : null}
          <AppText
            variant={variant === 'card' ? 'metricLg' : 'titleLg'}
            color="onHero"
            role="heading"
            aria-level={1}
          >
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="body" color="onHeroMuted">
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {action ? <View style={styles.action}>{action}</View> : null}
      </View>
      {children}
    </>
  );
  if (variant === 'card') {
    return (
      <View style={[styles.cardOuter, { paddingTop: (safeTop ? insets.top : 0) + theme.spacing.md }]}>
        <LinearGradient
          colors={[theme.colors.heroFrom, theme.colors.heroTo]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.card}
        >
          {content}
        </LinearGradient>
      </View>
    );
  }
  return (
    <LinearGradient
      colors={[theme.colors.heroFrom, theme.colors.heroTo]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.band,
        wide ? styles.bandCard : null,
        { paddingTop: (safeTop && !wide ? insets.top : 0) + theme.spacing.lg },
        overlap ? styles.overlap : null,
      ]}
    >
      {content}
    </LinearGradient>
  );
}

const useStyles = makeStyles((t) => ({
  band: {
    paddingHorizontal: t.layout.gutter,
    paddingBottom: t.spacing.lgx,
    gap: t.spacing.md,
    borderBottomLeftRadius: t.radius.sheet,
    borderBottomRightRadius: t.radius.sheet,
  },
  // From 768px the band is an inset rounded card in the centered content column.
  bandCard: {
    marginHorizontal: t.layout.gutter,
    marginTop: t.spacing.lg,
    borderRadius: t.radius.sheet,
  },
  overlap: { paddingBottom: t.spacing.huge },
  cardOuter: { paddingHorizontal: t.layout.gutter },
  card: {
    borderRadius: t.radius.sheet,
    padding: t.layout.gutter,
    gap: t.spacing.md,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  text: { flex: 1, minWidth: t.layout.headerTitleMin / 2, gap: t.spacing.xs / 2 },
  action: { flexShrink: 0 },
}));
