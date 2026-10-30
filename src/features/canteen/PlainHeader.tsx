import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Icon, IconButton } from '@/components';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { makeStyles, useTheme } from '@/theme';

type PlainHeaderProps = {
  /** Small uppercase line above the title. */
  eyebrow?: string;
  title: string;
  /** Browser tab title when it differs from `title` (default: `title`). */
  documentTitle?: string;
  /** One line with an info icon under the title. */
  hint?: string;
  back?: boolean;
};

/** Flat page header on the screen background (canteen Catat produksi and the full-screen forms). */
export function PlainHeader({ eyebrow, title, documentTitle, hint, back = false }: PlainHeaderProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  useDocumentTitle(documentTitle ?? title);
  return (
    <View style={[styles.wrap, { paddingTop: insets.top + theme.spacing.lg }]}>
      <View style={styles.row}>
        {back ? (
          <IconButton
            icon="arrow-left"
            accessibilityLabel={t('common.back')}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
        ) : null}
        <View style={styles.text}>
          {eyebrow ? (
            <AppText variant="captionXs" color="primaryText" style={styles.eyebrow}>
              {eyebrow}
            </AppText>
          ) : null}
          <AppText variant="metricLg" role="heading" aria-level={1}>
            {title}
          </AppText>
        </View>
      </View>
      {hint ? (
        <View style={styles.hint}>
          <Icon name="info" size="sm" color="success" />
          <AppText variant="labelSm" color="textMuted" style={styles.text}>
            {hint}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { paddingHorizontal: t.layout.gutter, gap: t.spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  text: { flex: 1, minWidth: 0 },
  eyebrow: { textTransform: 'uppercase' },
  hint: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
}));
