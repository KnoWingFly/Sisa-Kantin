import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, CountUp, Icon, PopOnChange } from '@/components';
import { useNow } from '@/hooks/useNow';
import { formatCount, formatTime } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import type { CanteenListing, ListingFilter } from '../api';

type OfferSummaryProps = {
  mode: ListingFilter;
  listings: CanteenListing[];
  pending: boolean;
  error?: boolean;
};

/**
 * The live strip inside the Penawaran header: what is still sellable right now, not a second
 * dashboard. History replaces it with one honest line so the header never lies about a finished tab.
 */
export function OfferSummary({ mode, listings, pending, error = false }: OfferSummaryProps) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const nowMs = useNow(60_000);

  if (pending) {
    return (
      <View style={styles.row} aria-hidden>
        {[0, 1, 2].map((cell) => (
          <View key={cell} style={[styles.cell, styles.placeholder]} />
        ))}
      </View>
    );
  }

  if (mode === 'history') {
    return (
      <AppText variant="labelMd" color="onHeroMuted">
        {t('offers.summaryHistory', { value: listings.length })}
      </AppText>
    );
  }

  if (error) return null;

  const available = listings.filter((listing) => listing.quantity_available > 0);
  const portionsLeft = available.reduce((sum, listing) => sum + listing.quantity_available, 0);
  const portionsReserved = listings.reduce((sum, listing) => sum + listing.reserved_portions, 0);
  const next = available
    .map((listing) => new Date(listing.pickup_deadline).getTime())
    .filter((ms) => ms > nowMs)
    .sort((a, b) => a - b)[0];

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Stat
          label={t('offers.summaryAvailable')}
          value={available.length}
          language={i18n.language}
        />
        <View style={styles.divider} aria-hidden />
        <Stat label={t('offers.summaryPortions')} value={portionsLeft} language={i18n.language} />
        <View style={styles.divider} aria-hidden />
        <Stat
          label={t('offers.summaryReserved')}
          value={portionsReserved}
          language={i18n.language}
        />
      </View>
      {next !== undefined ? (
        <View style={styles.next}>
          <Icon name="clock" size="sm" color="onHeroMuted" />
          <AppText variant="labelSm" color="onHeroMuted" style={styles.tabular}>
            {t('offers.summaryNext', {
              time: formatTime(new Date(next).toISOString(), i18n.language),
            })}
          </AppText>
        </View>
      ) : (
        <View style={styles.next}>
          <Icon name="tag" size="sm" color="onHeroMuted" />
          <AppText variant="labelSm" color="onHeroMuted">
            {t('offers.summaryEmpty')}
          </AppText>
        </View>
      )}
    </View>
  );
}

function Stat({ label, value, language }: { label: string; value: number; language: string }) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={styles.cell} accessibilityLabel={`${label}: ${value}`}>
      <PopOnChange trigger={value} from={theme.motion.pulseScale} style={styles.valueWrap}>
        <CountUp
          value={value}
          format={(next) => formatCount(next, language)}
          variant="titleLg"
          color="onHero"
          numberOfLines={1}
          style={styles.tabular}
        />
      </PopOnChange>
      <AppText variant="labelSm" color="onHeroMuted" numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.sm },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  cell: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  valueWrap: { alignSelf: 'flex-start' },
  divider: {
    width: t.layout.hairline,
    alignSelf: 'stretch',
    backgroundColor: t.colors.heroTile,
    marginHorizontal: t.spacing.md,
  },
  placeholder: {
    height: t.layout.icon.xl,
    backgroundColor: t.colors.heroTile,
    borderRadius: t.radius.sm,
    opacity: t.opacity.faint,
  },
  next: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  tabular: { fontVariant: ['tabular-nums'] },
}));
