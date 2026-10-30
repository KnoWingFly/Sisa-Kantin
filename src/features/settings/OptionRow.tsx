import { View } from 'react-native';

import { AppText, PressableScale } from '@/components';
import { makeStyles } from '@/theme';

type OptionRowProps = { label: string; selected: boolean; onPress: () => void; testID?: string };

/** Radio row inside a bottom sheet (language and theme choices). */
export function OptionRow({ label, selected, onPress, testID }: OptionRowProps) {
  const styles = useStyles();
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.row}
      testID={testID}
    >
      <AppText variant="bodyMedium" style={styles.label}>
        {label}
      </AppText>
      <View style={[styles.radio, selected ? styles.radioOn : null]}>
        {selected ? <View style={styles.dot} /> : null}
      </View>
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: t.layout.minTouchTarget + t.spacing.sm,
    paddingHorizontal: t.layout.cardPadding,
    borderRadius: t.radius.button,
    backgroundColor: t.colors.surfaceAlt,
  },
  label: { flex: 1 },
  radio: {
    width: t.spacing.xl,
    height: t.spacing.xl,
    borderRadius: t.radius.pill,
    borderWidth: t.layout.fieldBorder,
    borderColor: t.colors.borderInput,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: t.colors.primaryBright },
  dot: {
    width: t.spacing.md,
    height: t.spacing.md,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primaryBright,
  },
}));
