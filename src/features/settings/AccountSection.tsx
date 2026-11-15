import type { PropsWithChildren } from 'react';
import { View } from 'react-native';

import { AppText, Card, Icon, type IconName } from '@/components';
import { makeStyles } from '@/theme';

type AccountSectionProps = PropsWithChildren<{
  icon: IconName;
  title: string;
  /** One quiet line under the title. */
  description?: string;
  /**
   * Rows own their horizontal padding (Favorit, kata sandi): the body stops padding so they reach
   * the card edge. Text controls use the padded body.
   */
  flush?: boolean;
  /**
   * Phones hide the title block so Akun reads as a short stack of controls; tablet and desktop keep
   * it, because there the title is what gives the detail pane its context.
   */
  hideHeader?: boolean;
  testID?: string;
}>;

/** One title + card group of Akun (Tampilan, Bahasa, Keamanan) in the detail pane or on phone. */
export function AccountSection({
  icon,
  title,
  description,
  flush = false,
  hideHeader = false,
  testID,
  children,
}: AccountSectionProps) {
  const styles = useStyles();
  return (
    <Card padding="none" style={styles.card} testID={testID}>
      {hideHeader ? null : (
        <View style={styles.head}>
          <View style={styles.tile}>
            <Icon name={icon} size="lg" color="primaryText" />
          </View>
          <View style={styles.copy}>
            <AppText variant="titleMd" role="heading" aria-level={2}>
              {title}
            </AppText>
            {description ? (
              <AppText variant="labelSm" color="textMuted">
                {description}
              </AppText>
            ) : null}
          </View>
        </View>
      )}
      <View
        style={
          flush
            ? hideHeader
              ? styles.bodyFlushBare
              : styles.bodyFlush
            : hideHeader
              ? [styles.body, styles.bodyBare]
              : styles.body
        }
      >
        {children}
      </View>
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  card: { overflow: 'hidden' },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.xl,
    paddingTop: t.spacing.xl,
    paddingBottom: t.spacing.lg,
  },
  tile: {
    width: t.layout.iconTileLg,
    height: t.layout.iconTileLg,
    borderRadius: t.radius.button,
    backgroundColor: t.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  body: {
    paddingHorizontal: t.spacing.xl,
    paddingBottom: t.spacing.xl,
    gap: t.spacing.md,
  },
  // Without the title block the body needs its own top inset.
  bodyBare: { paddingTop: t.spacing.xl },
  bodyFlush: { paddingBottom: t.spacing.sm },
  bodyFlushBare: { paddingVertical: t.spacing.xs },
}));
