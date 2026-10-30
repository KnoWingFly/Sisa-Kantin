import type { PropsWithChildren } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles } from '@/theme';

/**
 * The ONE elevated card of a screen (DESIGN.md section 5): usually overlaps the gradient header.
 * Light: soft blue shadow. Dark: hairline plus a dark shadow.
 */
export function FloatingSummaryCard({
  children,
  style,
  testID,
}: PropsWithChildren<{ style?: StyleProp<ViewStyle>; testID?: string }>) {
  const styles = useStyles();
  return (
    <View style={[styles.card, style]} testID={testID}>
      {children}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    padding: t.spacing.lgx,
    gap: t.spacing.md,
    ...t.floating,
  },
}));
