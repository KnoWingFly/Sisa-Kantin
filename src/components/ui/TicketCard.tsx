import type { ReactNode } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { makeStyles, useTheme } from '@/theme';

type TicketCardProps = {
  /** Above the tear line (canteen, status, item). */
  top: ReactNode;
  /** Below the tear line (pickup code and actions). */
  bottom: ReactNode;
  /** Gradient strip along the top edge (an active ticket). */
  accent?: boolean;
  testID?: string;
};

/**
 * Pickup ticket: two parts separated by a dashed tear line with a notch on each side. It is the
 * one floating card of the Pesanan screen. The notches take the page background color.
 */
export function TicketCard({ top, bottom, accent = false, testID }: TicketCardProps) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={styles.card} testID={testID}>
      {accent ? (
        <LinearGradient
          colors={[theme.colors.primaryBright, theme.colors.success]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.strip}
        />
      ) : null}
      <View style={styles.part}>{top}</View>
      <TicketTear />
      <View style={styles.part}>{bottom}</View>
    </View>
  );
}

/**
 * The dashed line and its two notches, on its own so the offer card can share the pickup
 * ticket's tear. `soft` uses the quieter offer-card line instead of the input edge.
 */
export function TicketTear({ soft = false }: { soft?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.tear} aria-hidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.notch, styles.notchLeft]} />
      <View style={[styles.dash, soft ? styles.dashSoft : null]} />
      <View style={[styles.notch, styles.notchRight]} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    overflow: 'hidden',
    ...t.floating,
  },
  strip: { height: t.spacing.xs + t.spacing.xs / 2 },
  part: { padding: t.layout.cardPadding, gap: t.spacing.md },
  tear: { height: t.layout.notch, justifyContent: 'center' },
  dash: {
    marginHorizontal: t.layout.notch,
    borderTopWidth: t.layout.fieldBorder,
    borderStyle: 'dashed',
    borderColor: t.colors.borderInput,
  },
  dashSoft: {
    borderTopWidth: t.layout.hairline,
    borderColor: t.colors.tearLine,
  },
  notch: {
    position: 'absolute',
    top: 0,
    width: t.layout.notch,
    height: t.layout.notch,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.bg,
  },
  notchLeft: { left: -t.layout.notch / 2 },
  notchRight: { right: -t.layout.notch / 2 },
}));
