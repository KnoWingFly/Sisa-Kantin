import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { makeStyles } from '@/theme';

/** A big number with a label; announced as one sentence by screen readers. */
export function StatTile({
  label,
  value,
  testID,
}: {
  label: string;
  value: string;
  testID?: string;
}) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <View
      style={styles.tile}
      accessible
      accessibilityLabel={t('canteen.summary.tileA11y', { label, value })}
      testID={testID}
    >
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  tile: {
    flexGrow: 1,
    flexBasis: 150,
    padding: t.spacing.lg,
    gap: t.spacing.xs,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  value: { ...t.type.title1, color: t.colors.primary },
  label: { ...t.type.caption, color: t.colors.textMuted },
}));
