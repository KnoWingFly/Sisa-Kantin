import { router } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, HeroBand, Icon, IconButton, type IconName } from '@/components';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { makeStyles, type Theme } from '@/theme';

type StudentPageHeaderProps = PropsWithChildren<{
  title: string;
  subtitle?: string;
  /** Icon set before the subtitle when the line names a place (e.g. a canteen location). */
  subtitleIcon?: IconName;
  documentTitle?: string;
  action?: ReactNode;
  back?: boolean;
  width?: 'wide' | 'narrow';
  bottom?: keyof Theme['spacing'];
  /**
   * Phone only: extend the gradient behind the top of the first content card so the card owns
   * the seam. Omit it when the page starts with bare text (loading, error, empty) and wants the
   * rounded sheet edge instead.
   */
  overlap?: keyof Theme['spacing'];
}>;

/**
 * Shared responsive page header for student pages.
 *
 * Phones get a compact gradient sheet: a back/action bar when needed, then the title as the one
 * anchor with its subtitle as plain muted text. The sheet closes with a rounded bottom edge, or
 * squares off when the first card is tucked into it. Tablet and desktop keep the calm page-heading
 * row on the normal background.
 */
export function StudentPageHeader({
  title,
  subtitle,
  subtitleIcon,
  documentTitle,
  action,
  back = false,
  width = 'wide',
  bottom = 'xl',
  overlap,
  children,
}: StudentPageHeaderProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const { breakpoint } = useBreakpoint();
  useDocumentTitle(documentTitle ?? title);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/student'));

  if (breakpoint === 'phone') {
    return (
      <HeroBand bottom={bottom} overlap={overlap}>
        {back ? (
          <View style={styles.phoneBar}>
            <IconButton
              icon="arrow-left"
              tone="hero"
              accessibilityLabel={t('common.back')}
              onPress={goBack}
            />
            {action ? <View style={styles.action}>{action}</View> : null}
          </View>
        ) : null}

        <View style={styles.phoneTitleRow}>
          <View style={styles.text}>
            <AppText
              variant="metricLg"
              color="onHero"
              role="heading"
              aria-level={1}
              numberOfLines={2}
            >
              {title}
            </AppText>
            {subtitle ? (
              <View style={styles.subtitleRow}>
                {subtitleIcon ? <Icon name={subtitleIcon} size="sm" color="onHeroMuted" /> : null}
                <AppText
                  variant="body"
                  color="onHeroMuted"
                  numberOfLines={2}
                  style={styles.subtitleText}
                >
                  {subtitle}
                </AppText>
              </View>
            ) : null}
          </View>
          {action && !back ? <View style={styles.action}>{action}</View> : null}
        </View>

        {children}
      </HeroBand>
    );
  }

  return (
    <View style={[styles.pageHeader, width === 'narrow' ? styles.narrowPageHeader : null]}>
      <View style={styles.row}>
        {back ? (
          <IconButton icon="arrow-left" accessibilityLabel={t('common.back')} onPress={goBack} />
        ) : null}
        <View style={styles.text}>
          <AppText variant="metricLg" role="heading" aria-level={1} numberOfLines={1}>
            {title}
          </AppText>
          {subtitle ? (
            <View style={styles.subtitleRow}>
              {subtitleIcon ? <Icon name={subtitleIcon} size="sm" color="textMuted" /> : null}
              <AppText variant="body" color="textMuted" numberOfLines={1}>
                {subtitle}
              </AppText>
            </View>
          ) : null}
        </View>
        {action ? <View style={styles.action}>{action}</View> : null}
      </View>
      {children ? <View style={styles.headerContent}>{children}</View> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  text: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  pageHeader: {
    width: '100%',
    paddingHorizontal: t.layout.gutter,
    paddingTop: t.spacing.xxl,
    paddingBottom: t.spacing.lg,
    gap: t.spacing.lg,
    backgroundColor: t.colors.bg,
    borderBottomWidth: t.layout.hairline,
    borderBottomColor: t.colors.border,
  },
  narrowPageHeader: { maxWidth: t.layout.accountMaxWidth, alignSelf: 'center' },
  headerContent: { width: '100%', maxWidth: t.layout.columnWidth },
  phoneBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
    minHeight: t.layout.minTouchTarget,
  },
  phoneTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
  },
  subtitleText: { flexShrink: 1, minWidth: 0 },
  action: { flexShrink: 0 },
}));
