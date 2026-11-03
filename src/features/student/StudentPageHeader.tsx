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
  documentTitle?: string;
  icon?: IconName;
  action?: ReactNode;
  actionBelowOnPhone?: boolean;
  back?: boolean;
  width?: 'wide' | 'narrow';
  bottom?: keyof Theme['spacing'];
}>;

/** Shared responsive gradient header for student pages. */
export function StudentPageHeader({
  title,
  subtitle,
  documentTitle,
  icon,
  action,
  actionBelowOnPhone = false,
  back = false,
  width = 'wide',
  bottom = 'xl',
  children,
}: StudentPageHeaderProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const { breakpoint } = useBreakpoint();
  const actionBelow = actionBelowOnPhone && breakpoint === 'phone';
  useDocumentTitle(documentTitle ?? title);

  const headingRow = (
    <View style={styles.row}>
      {back ? (
        <IconButton
          icon="arrow-left"
          tone={breakpoint === 'phone' ? 'hero' : 'neutral'}
          accessibilityLabel={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/student'))}
        />
      ) : icon && breakpoint === 'phone' ? (
        <View style={styles.iconTile}>
          <Icon name={icon} size="lg" color="onHero" />
        </View>
      ) : null}
      <View style={styles.text}>
        <AppText
          variant={breakpoint === 'phone' ? 'titleLg' : 'metricLg'}
          color={breakpoint === 'phone' ? 'onHero' : 'text'}
          role="heading"
          aria-level={1}
          numberOfLines={1}
        >
          {title}
        </AppText>
        {subtitle ? (
          breakpoint === 'phone' ? (
            <View style={styles.subtitlePill}>
              <Icon name="map-pin" size="sm" color="onHeroMuted" />
              <AppText variant="labelMd" color="onHeroMuted" numberOfLines={1}>
                {subtitle}
              </AppText>
            </View>
          ) : (
            <AppText variant="body" color="textMuted" numberOfLines={1}>
              {subtitle}
            </AppText>
          )
        ) : null}
      </View>
      {action && !actionBelow ? <View style={styles.action}>{action}</View> : null}
    </View>
  );

  if (breakpoint !== 'phone') {
    return (
      <View style={[styles.pageHeader, width === 'narrow' ? styles.narrowPageHeader : null]}>
        {headingRow}
        {children ? <View style={styles.headerContent}>{children}</View> : null}
      </View>
    );
  }

  return (
    <HeroBand bottom={bottom}>
      {headingRow}
      {action && actionBelow ? <View style={styles.actionBelow}>{action}</View> : null}
      {children}
    </HeroBand>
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
  subtitlePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: t.spacing.xs,
    marginTop: t.spacing.xs / 2,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.heroTile,
  },
  action: { flexShrink: 0 },
  actionBelow: { alignSelf: 'flex-end' },
  iconTile: {
    width: t.layout.thumbSize,
    height: t.layout.thumbSize,
    borderRadius: t.radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.heroTile,
  },
}));
