import { useTranslation } from 'react-i18next';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText, ConsumeByChip, PressableScale, TextField } from '@/components';
import { useNow } from '@/hooks/useNow';
import { formatTime } from '@/lib/format';
import { makeStyles } from '@/theme';

import { deadlineFromNow } from '../listingForm';

const QUICK_DEADLINES = [
  { minutes: 30, key: 'createListing.deadline30' },
  { minutes: 60, key: 'createListing.deadline60' },
  { minutes: 120, key: 'createListing.deadline120' },
] as const;

type TimeStepProps = {
  cookedText: string | null;
  /** The time shown before the canteen types one (the moment the screen opened). */
  cookedDefault: string;
  cookedAt: Date | null;
  consumeBy: Date | null;
  shelfLifeHours: number | null;
  deadline: Date | null;
  mode: number | 'custom' | null;
  clock: string;
  onChangeCooked: (text: string) => void;
  onPickQuick: (minutes: number) => void;
  onPickCustom: () => void;
  onChangeClock: (text: string) => void;
  cookedError?: string;
  deadlineError?: string;
};

export function TimeStep({
  cookedText,
  cookedDefault,
  cookedAt,
  consumeBy,
  shelfLifeHours,
  deadline,
  mode,
  clock,
  onChangeCooked,
  onPickQuick,
  onPickCustom,
  onChangeClock,
  cookedError,
  deadlineError,
}: TimeStepProps) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const nowMs = useNow(30_000);
  const deadlineInvalid =
    deadline !== null && consumeBy !== null && deadline.getTime() > consumeBy.getTime();
  const time = (value: Date | null) =>
    value ? formatTime(value.toISOString(), i18n.language) : '—';
  // A gap is only read when both ends exist and the order is real, so a deadline past the eat-by
  // limit leaves the rail unlabeled instead of printing a negative duration.
  const gap = (from: Date | null, to: Date | null) => {
    if (!from || !to) return null;
    const minutes = Math.round((to.getTime() - from.getTime()) / 60_000);
    if (minutes <= 0) return null;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours === 0) return t('createListing.timelineGapMinutes', { minutes });
    if (rest === 0) return t('createListing.timelineGapHours', { hours });
    return t('createListing.timelineGapHoursMinutes', { hours, minutes: rest });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.timesRow}>
        <View style={styles.timeField}>
          <TextField
            label={t('createListing.cookedAt')}
            value={cookedText ?? cookedDefault}
            onChangeText={onChangeCooked}
            placeholder={t('createListing.clockPlaceholder')}
            helper={t('createListing.cookedAtHint')}
            inputMode="numeric"
            maxLength={5}
            error={cookedError}
            testID="listing-cooked-at"
          />
        </View>
        <View style={styles.timeField}>
          <AppText variant="labelMd">{t('createListing.consumeBy')}</AppText>
          {consumeBy ? (
            <ConsumeByChip iso={consumeBy.toISOString()} testID="listing-consume-by" />
          ) : (
            <AppText color="textMuted">{t('createListing.consumeByPending')}</AppText>
          )}
          {consumeBy && shelfLifeHours !== null ? (
            <AppText variant="labelSm" color="textMuted">
              {t('createListing.consumeByHelper', { count: shelfLifeHours })}
            </AppText>
          ) : null}
        </View>
      </View>

      <View style={styles.timeline} aria-hidden>
        <TimelineStop
          label={t('createListing.timelineCooked')}
          value={time(cookedAt)}
          tone={styles.dotPrimary}
          gap={gap(cookedAt, deadline)}
        />
        <TimelineStop
          label={t('createListing.timelineDeadline')}
          value={time(deadline)}
          tone={deadlineInvalid ? styles.dotDanger : styles.dotPrimary}
          gap={gap(deadline, consumeBy)}
          gapDanger={deadlineInvalid}
        />
        <TimelineStop
          label={t('createListing.timelineConsume')}
          value={time(consumeBy)}
          tone={consumeBy ? styles.dotUrgency : styles.dotPending}
          last
        />
      </View>

      <View style={styles.options}>
        {QUICK_DEADLINES.map(({ minutes, key }) => {
          const selected = mode === minutes;
          const target = deadlineFromNow(minutes, nowMs);
          const tooLate = consumeBy !== null && target.getTime() > consumeBy.getTime();
          const targetTime = formatTime(target.toISOString(), i18n.language);
          return (
            <PressableScale
              key={minutes}
              containerStyle={styles.optionContainer}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled: tooLate }}
              accessibilityLabel={`${t(key)}, ${
                tooLate
                  ? t('createListing.deadlineTooLate')
                  : t('createListing.deadlineBy', { time: targetTime })
              }`}
              disabled={tooLate}
              onPress={() => onPickQuick(minutes)}
              style={[
                styles.option,
                selected ? styles.optionSelected : null,
                tooLate ? styles.optionDisabled : null,
              ]}
              testID={`listing-deadline-${minutes}`}
            >
              <AppText variant="titleMd">{t(key)}</AppText>
              <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
                {tooLate
                  ? t('createListing.deadlineTooLate')
                  : t('createListing.deadlineBy', { time: targetTime })}
              </AppText>
            </PressableScale>
          );
        })}
        <PressableScale
          containerStyle={styles.optionContainer}
          accessibilityRole="radio"
          accessibilityState={{ checked: mode === 'custom' }}
          accessibilityLabel={t('createListing.deadlineCustom')}
          onPress={onPickCustom}
          style={[styles.option, mode === 'custom' ? styles.optionSelected : null]}
          testID="listing-deadline-custom"
        >
          <AppText variant="titleMd">{t('createListing.deadlineCustom')}</AppText>
          <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
            {clock
              ? t('createListing.deadlineBy', { time: clock })
              : t('createListing.clockPlaceholder')}
          </AppText>
        </PressableScale>
      </View>

      {mode === 'custom' ? (
        <TextField
          label={t('createListing.clock')}
          value={clock}
          onChangeText={onChangeClock}
          placeholder={t('createListing.clockPlaceholder')}
          inputMode="numeric"
          maxLength={5}
          testID="listing-clock"
        />
      ) : null}

      {deadline ? (
        <AppText
          variant="labelMd"
          color={deadlineInvalid ? 'danger' : 'textMuted'}
          testID="listing-deadline-helper"
        >
          {t('createListing.deadlineHelper', {
            time: formatTime(deadline.toISOString(), i18n.language),
          })}
        </AppText>
      ) : null}

      {deadlineError ? (
        <AppText variant="labelSm" color="danger" role="alert">
          {deadlineError}
        </AppText>
      ) : (
        <AppText variant="labelSm" color="textMuted">
          {t('createListing.step4Hint')}
        </AppText>
      )}
    </View>
  );
}

function TimelineStop({
  label,
  value,
  tone,
  gap,
  gapDanger = false,
  last = false,
}: {
  label: string;
  value: string;
  tone: StyleProp<ViewStyle>;
  /** Duration printed on the rail towards the next stop, when both times exist. */
  gap?: string | null;
  gapDanger?: boolean;
  last?: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={styles.stop}>
      <View style={styles.railRow}>
        <View style={[styles.dot, tone]} />
        {last ? null : (
          <View style={styles.connector}>
            <View style={[styles.line, gapDanger ? styles.lineDanger : null]} />
            {gap ? (
              <AppText variant="captionXs" color="textMuted" style={styles.gap}>
                {gap}
              </AppText>
            ) : null}
            {gap ? <View style={[styles.line, gapDanger ? styles.lineDanger : null]} /> : null}
          </View>
        )}
      </View>
      <AppText variant="labelMd" numberOfLines={1} style={styles.tabular}>
        {value}
      </AppText>
      <AppText variant="captionXs" color="textMuted" numberOfLines={2}>
        {label}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.md },
  timesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md },
  timeField: { flex: 1, minWidth: t.layout.gridCellMin / 2, gap: t.spacing.sm },
  timeline: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: t.spacing.sm,
    paddingBottom: t.spacing.sm,
  },
  /** Each stop owns the rail segment to its right, so the dot always sits on the line. */
  stop: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  railRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: t.spacing.lg,
  },
  dot: {
    width: t.layout.timelineDot,
    height: t.layout.timelineDot,
    borderRadius: t.radius.pill,
  },
  dotPrimary: { backgroundColor: t.colors.primary },
  dotUrgency: { backgroundColor: t.colors.urgency },
  dotDanger: { backgroundColor: t.colors.danger },
  dotPending: { backgroundColor: t.colors.stockTrack },
  connector: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    // Overlap the next dot by a hair so no subpixel seam shows between the line and the dot.
    marginRight: -1,
  },
  line: {
    flex: 1,
    height: t.layout.timelineLine,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.stockTrack,
  },
  lineDanger: { backgroundColor: t.colors.danger },
  gap: { marginHorizontal: t.spacing.xs },
  tabular: { fontVariant: ['tabular-nums'] },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  optionContainer: { flexGrow: 1, flexBasis: t.layout.deadlineOptionMin, minWidth: 0 },
  option: {
    flex: 1,
    minHeight: t.layout.buttonHeightCompact,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.lg,
    borderWidth: t.layout.focusRingWidth,
    borderColor: 'transparent',
    backgroundColor: t.colors.surfaceAlt,
    gap: t.spacing.xs / 2,
  },
  optionSelected: { borderColor: t.colors.primaryBright, backgroundColor: t.colors.primarySoft },
  optionDisabled: { opacity: t.opacity.disabled },
}));
