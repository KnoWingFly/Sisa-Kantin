import { View } from 'react-native';

import { AppText } from '@/components';
import { makeStyles } from '@/theme';

type FormSectionProps = {
  step: number;
  title: string;
  subtitle: string;
};

/** Numbered form section: the number is a quiet marker, not a decorative badge. */
export function FormSection({ step, title, subtitle }: FormSectionProps) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <View style={styles.step}>
          <AppText variant="labelMd" color="primaryText">
            {step}
          </AppText>
        </View>
        <View style={styles.text}>
          <AppText variant="titleMd" role="heading" aria-level={3}>
            {title}
          </AppText>
          <AppText variant="labelSm" color="textMuted">
            {subtitle}
          </AppText>
        </View>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  section: { gap: t.spacing.md },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  step: {
    width: t.layout.icon.xl,
    height: t.layout.icon.xl,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: t.spacing.xs / 2,
  },
  text: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
}));
