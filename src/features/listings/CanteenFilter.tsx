import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { Chip } from '@/components';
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
      // Vertical padding keeps the keyboard focus ring inside the scroll view (never clipped).
      contentContainerStyle={styles.row}
      style={styles.scroll}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('listings.filterLabel')}
    >
      {options.map((option) => (
        <Chip
          key={option.id ?? 'all'}
          label={option.name}
          role="radio"
          selected={option.id === selected}
          onPress={() => onSelect(option.id)}
          icon={option.id === null ? 'layout-grid' : 'store'}
          testID={`filter-${option.id ?? 'all'}`}
        />
      ))}
    </ScrollView>
  );
}

const useStyles = makeStyles((t) => ({
  // Bleed to the screen edge on phones so chips scroll under the gutter.
  scroll: { marginHorizontal: -t.layout.gutter, flexGrow: 0 },
  row: {
    gap: t.spacing.sm,
    paddingVertical: t.spacing.xs,
    paddingHorizontal: t.layout.gutter,
  },
}));
