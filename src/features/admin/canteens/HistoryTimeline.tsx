import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, FadeRise, Icon, type IconName } from '@/components';
import { formatDate, formatTime, jakartaDate } from '@/lib/format';
import { makeStyles, useTheme, type ColorTokens } from '@/theme';

import type { HistoryRow } from '../api';
import { relativeTime } from '../relativeTime';

type Tone = { bg: keyof ColorTokens; fg: keyof ColorTokens };

const ACTION_ICON: Record<HistoryRow['action'], IconName> = {
  canteen_created: 'store',
  canteen_updated: 'pencil',
  canteen_deactivated: 'ban',
  canteen_reactivated: 'rotate-ccw',
  password_reset: 'key-round',
};

const ACTION_TONE: Record<HistoryRow['action'], Tone> = {
  canteen_created: { bg: 'primarySoft', fg: 'primaryText' },
  canteen_updated: { bg: 'surfaceAlt', fg: 'textMuted' },
  canteen_deactivated: { bg: 'dangerSoft', fg: 'dangerText' },
  canteen_reactivated: { bg: 'successSoft', fg: 'success' },
  password_reset: { bg: 'urgencySoft', fg: 'urgency' },
};

function describe(row: HistoryRow, t: TFunction): string {
  const d = row.details;
  switch (row.action) {
    case 'canteen_created':
      return t('admin.detail.actionCreated');
    case 'canteen_updated': {
      const before = d.before as { name?: unknown } | undefined;
      const after = d.after as { name?: unknown } | undefined;
      const text = t('admin.detail.actionUpdated');
      return typeof before?.name === 'string' &&
        typeof after?.name === 'string' &&
        before.name !== after.name
        ? `${text}: ${t('admin.detail.updatedDetail', { before: before.name, after: after.name })}`
        : text;
    }
    case 'canteen_deactivated': {
      const text = t('admin.detail.actionDeactivated');
      return typeof d.closed_listings === 'number' && typeof d.cancelled_orders === 'number'
        ? `${text}: ${t('admin.detail.deactivatedDetail', {
            listings: d.closed_listings,
            orders: d.cancelled_orders,
          })}`
        : text;
    }
    case 'canteen_reactivated':
      return t('admin.detail.actionReactivated');
    case 'password_reset':
      return t('admin.detail.actionPasswordReset');
  }
}

type Group = { day: string; rows: HistoryRow[] };

function groupByDay(rows: readonly HistoryRow[]): Group[] {
  const groups: Group[] = [];
  for (const row of rows) {
    const day = jakartaDate(new Date(row.created_at).getTime());
    const last = groups[groups.length - 1];
    if (last?.day === day) last.rows.push(row);
    else groups.push({ day, rows: [row] });
  }
  return groups;
}

/** Audit timeline grouped by Jakarta day, with the actor and both relative and clock time. */
export function HistoryTimeline({ rows }: { rows: readonly HistoryRow[] }) {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const groups = groupByDay(rows);
  const [now] = useState(() => Date.now());
  const today = jakartaDate(now);
  const yesterday = jakartaDate(now - 24 * 60 * 60 * 1000);

  const dayLabel = (day: string) =>
    day === today
      ? t('admin.detail.dayToday')
      : day === yesterday
        ? t('admin.detail.dayYesterday')
        : formatDate(day, i18n.language);

  return (
    <View style={styles.wrap}>
      {groups.map((group) => (
        <View key={group.day} style={styles.group}>
          <AppText variant="labelMd" color="textMuted" style={styles.day}>
            {dayLabel(group.day)}
          </AppText>
          {group.rows.map((row, index) => {
            const tone = ACTION_TONE[row.action];
            const lastInGroup = index === group.rows.length - 1;
            return (
              <FadeRise key={row.id} index={index}>
                <View style={styles.row}>
                  <View style={styles.rail}>
                    <View style={[styles.icon, { backgroundColor: theme.colors[tone.bg] }]}>
                      <Icon name={ACTION_ICON[row.action]} size="sm" color={tone.fg} />
                    </View>
                    {lastInGroup ? null : <View style={styles.line} />}
                  </View>
                  <View style={styles.body}>
                    <AppText>
                      <AppText variant="bodyStrong">
                        {row.actor_name ?? t('admin.detail.actorUnknown')}
                      </AppText>{' '}
                      {describe(row, t)}
                    </AppText>
                    <AppText variant="labelSm" color="textMuted">
                      {relativeTime(row.created_at, i18n.language)} ·{' '}
                      {t('admin.list.at', {
                        time: formatTime(row.created_at, i18n.language),
                      })}
                    </AppText>
                  </View>
                </View>
              </FadeRise>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.xl },
  group: { gap: 0 },
  day: { textTransform: 'uppercase', marginBottom: t.spacing.sm },
  row: { flexDirection: 'row', gap: t.spacing.md },
  rail: { alignItems: 'center', width: t.layout.iconTile - t.spacing.lg },
  icon: {
    width: t.layout.iconTile - t.spacing.lg,
    height: t.layout.iconTile - t.spacing.lg,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: { flex: 1, width: t.layout.hairline, backgroundColor: t.colors.border },
  body: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2, paddingBottom: t.spacing.lg },
}));
