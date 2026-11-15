import type { PropsWithChildren } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText, Card, Icon, PressableScale, type IconName } from '@/components';
import { makeStyles } from '@/theme';

type SectionCardProps = PropsWithChildren<{
  title: string;
  subtitle?: string;
  action?: {
    label: string;
    onPress: () => void;
    accessibilityLabel?: string;
    icon?: IconName;
  };
  style?: StyleProp<ViewStyle>;
  testID?: string;
}>;

/**
 * One flat Dampak section: a title, an optional line of context and an optional quiet pill
 * action. The page keeps a single elevated card (the garden hero), so every section here stays
 * on the surface with the shared card radius.
 */
export function SectionCard({
  title,
  subtitle,
  action,
  style,
  testID,
  children,
}: SectionCardProps) {
  const styles = useStyles();
  return (
    <Card style={[styles.card, style]} testID={testID}>
      <View style={styles.head}>
        <View style={styles.headCopy}>
          <AppText variant="titleMd" role="heading" aria-level={2}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="labelSm" color="textMuted">
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {action ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={action.accessibilityLabel ?? action.label}
            onPress={action.onPress}
            style={styles.action}
          >
            <AppText variant="labelMd" color="primaryText" numberOfLines={1}>
              {action.label}
            </AppText>
            <Icon name={action.icon ?? 'chevron-right'} size="xs" color="primaryText" />
          </PressableScale>
        ) : null}
      </View>
      {children}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  card: { gap: t.spacing.md },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.sm,
  },
  headCopy: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    minHeight: t.spacing.xxl,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primarySoft,
  },
}));
