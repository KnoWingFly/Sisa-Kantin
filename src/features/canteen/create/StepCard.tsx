import type { PropsWithChildren } from 'react';
import { View } from 'react-native';

import { AppText, Card } from '@/components';
import { makeStyles } from '@/theme';

type StepCardProps = PropsWithChildren<{
  title: string;
  hint?: string;
  /** The menu picker is a grid of real cards, so it never sits inside another card. */
  card?: boolean;
}>;

export function StepCard({ title, hint, card = true, children }: StepCardProps) {
  const styles = useStyles();
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <AppText variant="titleLg" role="heading" aria-level={2}>
          {title}
        </AppText>
        {hint ? (
          <AppText variant="labelSm" color="textMuted">
            {hint}
          </AppText>
        ) : null}
      </View>
      {card ? <Card style={styles.card}>{children}</Card> : children}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.md },
  head: { gap: t.spacing.xs },
  card: { gap: t.spacing.md },
}));
