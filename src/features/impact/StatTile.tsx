import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme';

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

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    flexBasis: 150,
    padding: spacing.lg,
    gap: spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  value: { ...typography.title, color: colors.primary },
  label: { ...typography.caption, color: colors.textMuted },
});
