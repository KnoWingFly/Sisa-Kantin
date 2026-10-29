import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { makeStyles } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  /** Shows a back button (pushed screens). */
  back?: boolean;
  /** Right-side content, e.g. a primary action. */
  action?: ReactNode;
};

/** Screen title (h1) with an optional back button, subtitle and action. */
export function ScreenHeader({ title, subtitle, back = false, action }: ScreenHeaderProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  useDocumentTitle(title);
  return (
    <View style={styles.row}>
      {back ? (
        <IconButton
          icon="arrow-left"
          accessibilityLabel={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          testID="header-back"
        />
      ) : null}
      <View style={styles.text}>
        <AppText variant="title1" role="heading" aria-level={1}>
          {title}
        </AppText>
        {subtitle ? <AppText color="textMuted">{subtitle}</AppText> : null}
      </View>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, flexWrap: 'wrap' },
  text: { flex: 1, minWidth: t.layout.headerTitleMin, gap: t.spacing.xs },
  action: { flexShrink: 0 },
}));
