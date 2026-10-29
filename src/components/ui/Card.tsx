import type { PropsWithChildren } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles } from '@/theme';

type CardProps = PropsWithChildren<{
  /** 'none' for cards whose content (e.g. a photo) touches the edges. */
  padding?: 'none' | 'md' | 'lg';
  tone?: 'surface' | 'soft';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}>;

/** Surface container: lg radius, soft shadow in light mode, 1px border in dark mode. */
export function Card({ padding = 'lg', tone = 'surface', style, testID, children }: CardProps) {
  const styles = useStyles();
  return (
    <View
      style={[styles.card, tone === 'soft' ? styles.soft : null, styles[padding], style]}
      testID={testID}
    >
      {children}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    gap: t.spacing.md,
    ...t.elevation,
  },
  soft: { backgroundColor: t.colors.primarySoft, boxShadow: 'none' },
  none: { padding: 0 },
  md: { padding: t.spacing.md },
  lg: { padding: t.spacing.lg },
}));
