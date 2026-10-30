import type { PropsWithChildren } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles } from '@/theme';

type CardProps = PropsWithChildren<{
  /** 'none' for cards whose content (e.g. a photo) touches the edges. */
  padding?: 'none' | 'md' | 'lg' | 'xl';
  /** surface: flat white card; soft: primarySoft fill (info banners). Never nest a card in a card. */
  tone?: 'surface' | 'soft';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}>;

/** Flat surface (DESIGN.md section 5): radius 20, no shadow, a hairline in dark mode only. */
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
    borderRadius: t.radius.card,
    gap: t.spacing.md,
    ...t.elevation,
  },
  soft: { backgroundColor: t.colors.primarySoft, borderWidth: 0 },
  none: { padding: 0 },
  md: { padding: t.spacing.md },
  lg: { padding: t.layout.cardPadding },
  xl: { padding: t.spacing.lgx },
}));
