import { View } from 'react-native';

import { makeStyles } from '@/theme';

import { AppText } from './AppText';
import { Card } from './Card';
import { CountUp } from './CountUp';

export type Metric = {
  label: string;
  /** Already formatted (tabular numbers). */
  value: string;
  /** The raw number behind `value`: when given, it counts up once (impact numbers). */
  countUp?: { value: number; format: (value: number) => string };
  caption?: string;
  /** Color of the number (default text). */
  tone?: 'default' | 'primary' | 'urgency' | 'success';
};

type MetricRowProps = {
  metrics: readonly Metric[];
  /** 'card' (default) wraps the metrics in ONE card; 'bare' lays them out for use inside a card. */
  variant?: 'card' | 'bare';
  testID?: string;
};

/** Several metrics side by side in ONE card, separated by spacing (never one card per metric). */
export function MetricRow({ metrics, variant = 'card', testID }: MetricRowProps) {
  const styles = useStyles();
  const row = (
    <View style={styles.row} testID={variant === 'bare' ? testID : undefined}>
      {metrics.map((m, index) => (
        <View key={m.label} style={styles.item}>
          {index > 0 ? <View style={styles.divider} /> : null}
          <View
            style={styles.cell}
            accessible
            accessibilityLabel={`${m.label}: ${m.value}${m.caption ? ` ${m.caption}` : ''}`}
          >
            <AppText variant="captionXs" color="textMuted" align="center" numberOfLines={2}>
              {m.label}
            </AppText>
            {m.countUp ? (
              <CountUp
                value={m.countUp.value}
                format={m.countUp.format}
                variant="titleLg"
                color={TONE[m.tone ?? 'default']}
                align="center"
                numberOfLines={1}
                adjustsFontSizeToFit
              />
            ) : (
              <AppText
                variant="titleLg"
                color={TONE[m.tone ?? 'default']}
                align="center"
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {m.value}
              </AppText>
            )}
            {m.caption ? (
              <AppText variant="captionXs" color="textMuted" align="center">
                {m.caption}
              </AppText>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
  return variant === 'bare' ? row : <Card testID={testID}>{row}</Card>;
}

const TONE = {
  default: 'text',
  primary: 'primaryText',
  urgency: 'urgency',
  success: 'success',
} as const;

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', alignItems: 'center' },
  item: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  divider: {
    width: t.layout.hairline,
    alignSelf: 'stretch',
    backgroundColor: t.colors.borderInput,
    opacity: 0.35,
  },
  cell: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: t.spacing.xs / 2,
    paddingHorizontal: t.spacing.xs,
  },
}));
