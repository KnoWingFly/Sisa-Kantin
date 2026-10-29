import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text } from 'react-native';

import { makeStyles } from '@/theme';

import type { Canteen } from './api';

type CanteenFilterProps = {
  canteens: Canteen[];
  selected: string | null;
  onSelect: (canteenId: string | null) => void;
};

/** Horizontal chips: "All canteens" plus one per canteen. Radio semantics for screen readers. */
export function CanteenFilter({ canteens, selected, onSelect }: CanteenFilterProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const options: { id: string | null; name: string }[] = [
    { id: null, name: t('listings.filterAll') },
    ...canteens,
  ];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('listings.filterLabel')}
    >
      {options.map((option) => {
        const active = option.id === selected;
        return (
          <Pressable
            key={option.id ?? 'all'}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            accessibilityLabel={option.name}
            onPress={() => onSelect(option.id)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.label, active && styles.labelActive]}>{option.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const useStyles = makeStyles((t) => ({
  row: { gap: t.spacing.sm, paddingVertical: t.spacing.xs },
  chip: {
    minHeight: t.layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
  chipActive: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  label: { ...t.type.label, color: t.colors.text },
  labelActive: { color: t.colors.onPrimary },
}));
