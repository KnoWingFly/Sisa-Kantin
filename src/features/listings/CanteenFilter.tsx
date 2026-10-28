import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { colors, layout, radius, spacing, typography } from '@/theme';

import type { Canteen } from './api';

type CanteenFilterProps = {
  canteens: Canteen[];
  selected: string | null;
  onSelect: (canteenId: string | null) => void;
};

/** Horizontal chips: "All canteens" plus one per canteen. Radio semantics for screen readers. */
export function CanteenFilter({ canteens, selected, onSelect }: CanteenFilterProps) {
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

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingVertical: spacing.xs },
  chip: {
    minHeight: layout.minTouchTarget - 8,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  label: { ...typography.label, color: colors.text },
  labelActive: { color: colors.onPrimary },
});
