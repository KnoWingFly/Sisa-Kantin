import { View } from 'react-native';

import { makeStyles } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

type QuickActionProps = {
  label: string;
  icon: IconName;
  onPress: () => void;
  testID?: string;
};

/** Rounded-square icon tile with a label under it (canteen Beranda shortcuts). */
export function QuickAction({ label, icon, onPress, testID }: QuickActionProps) {
  const styles = useStyles();
  return (
    <PressableScale
      containerStyle={styles.cell}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.item}
      testID={testID}
    >
      <View style={styles.tile}>
        <Icon name={icon} size="xl" color="primaryText" />
      </View>
      <AppText variant="labelSm" align="center" numberOfLines={2}>
        {label}
      </AppText>
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  cell: { flex: 1, minWidth: 0 },
  item: {
    alignItems: 'center',
    gap: t.spacing.xs,
    padding: t.spacing.md,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    ...t.elevation,
  },
  tile: {
    width: t.layout.quickActionIcon,
    height: t.layout.quickActionIcon,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
}));
