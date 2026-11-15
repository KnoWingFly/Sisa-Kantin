import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ErrorState, Screen, Skeleton, Toast } from '@/components';
import { campus } from '@/config/campus';
import { StudentPageHeader } from '@/features/student/StudentPageHeader';
import { rpcErrorText } from '@/lib/rpcErrors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, useTheme } from '@/theme';

import {
  fetchCampusImpactSummary,
  fetchMyImpactByCanteen,
  fetchMyImpactOverview,
  fetchMyRecentRescues,
  fetchMyWeekImpact,
  impactKeys,
  setMyWeeklyGoal,
  type ImpactOverview,
  type WeekImpactRow,
} from './api';
import { CampusImpactCard } from './CampusImpactCard';
import { CanteenBreakdown } from './CanteenBreakdown';
import { GoalSheet } from './GoalSheet';
import { ImpactEmpty } from './ImpactEmpty';
import { ImpactHero } from './ImpactHero';
import { RecentRescues } from './RecentRescues';
import { WeekCard } from './WeekCard';

const RECENT_LIMIT = 5;
const FALLBACK_GOAL = 10;

/**
 * Dampak as a small garden: all-time totals in the hero, this week as seven stems, the rescue vine,
 * and the canteen beds. Below the rail breakpoint everything stacks; from there the canteens and
 * campus totals move into a quiet right rail.
 *
 * All numbers come from the student impact RPCs; the page never invents a name, a date or a goal.
 */
export function MyImpactScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const { breakpoint, width } = useBreakpoint();
  const queryClient = useQueryClient();
  const [goalOpen, setGoalOpen] = useState(false);
  const [goalDraft, setGoalDraft] = useState(FALLBACK_GOAL);
  const [toast, setToast] = useState<string | null>(null);

  const overview = useQuery({ queryKey: impactKeys.overview, queryFn: fetchMyImpactOverview });
  const week = useQuery({ queryKey: impactKeys.week, queryFn: fetchMyWeekImpact });
  const byCanteen = useQuery({
    queryKey: impactKeys.byCanteen,
    queryFn: fetchMyImpactByCanteen,
  });
  const recent = useQuery({
    queryKey: impactKeys.recent(RECENT_LIMIT),
    queryFn: () => fetchMyRecentRescues(RECENT_LIMIT),
  });
  const campusSummary = useQuery({
    queryKey: impactKeys.campusSummary,
    queryFn: fetchCampusImpactSummary,
  });

  const rail = breakpoint !== 'phone' && width >= theme.layout.impactRailBreakpoint;
  const twoUp = !rail && breakpoint !== 'phone';
  const goalValue =
    overview.data?.weekly_goal_portions ?? week.data?.[0]?.weekly_goal_portions ?? FALLBACK_GOAL;

  const goalMutation = useMutation({
    mutationFn: setMyWeeklyGoal,
    onSuccess: (saved) => {
      queryClient.setQueryData<ImpactOverview>(impactKeys.overview, (old) =>
        old ? { ...old, weekly_goal_portions: saved } : old,
      );
      queryClient.setQueryData<WeekImpactRow[]>(impactKeys.week, (old) =>
        old?.map((row) => ({ ...row, weekly_goal_portions: saved })),
      );
      void queryClient.invalidateQueries({ queryKey: impactKeys.overview });
      void queryClient.invalidateQueries({ queryKey: impactKeys.week });
      setGoalOpen(false);
      setToast(t('impact.goalSaved'));
    },
  });

  const refetchers = [overview, week, byCanteen, recent, campusSummary];
  const refreshing = refetchers.some((query) => query.isRefetching);
  const refetchAll = () => {
    void Promise.all(refetchers.map((query) => query.refetch()));
  };

  const openGoal = () => {
    goalMutation.reset();
    setGoalDraft(goalValue);
    setGoalOpen(true);
  };
  const closeGoal = () => {
    if (goalMutation.isPending) return;
    goalMutation.reset();
    setGoalOpen(false);
  };
  const browse = () => router.navigate('/student');
  const openOrders = () => router.navigate('/student/orders');

  return (
    <Screen padded={false} safeTop={false} refreshing={refreshing} onRefresh={refetchAll}>
      <StudentPageHeader
        title={t('impact.screenTitle')}
        subtitle={t('impact.headerSubtitle', { campus: campus.shortName })}
        bottom={breakpoint === 'phone' ? 'xl' : 'lg'}
        overlap={overview.data ? 'xl' : undefined}
      />
      <View style={styles.body}>
        {toast ? <Toast message={toast} tone="success" onHide={() => setToast(null)} /> : null}

        {!overview.data ? (
          overview.isError ? (
            <ErrorState
              message={rpcErrorText(t, overview.error)}
              onRetry={() => overview.refetch()}
            />
          ) : (
            <ImpactSkeleton />
          )
        ) : overview.data.picked_up_orders === 0 ? (
          <View style={styles.stack}>
            <ImpactEmpty onBrowse={browse} onOrders={openOrders} />
            <CampusImpactCard totals={campusSummary.data} onBrowse={browse} />
          </View>
        ) : (
          <View style={styles.stack}>
            <ImpactHero overview={overview.data} />
            <View style={[styles.columns, rail ? styles.columnsRail : null]}>
              <View style={styles.main}>
                <WeekCard
                  days={week.data}
                  error={week.error}
                  onRetry={() => week.refetch()}
                  onSetGoal={openGoal}
                />
                <RecentRescues
                  rescues={recent.data}
                  error={recent.error}
                  onRetry={() => recent.refetch()}
                  onViewAll={openOrders}
                />
              </View>
              <View
                style={[
                  styles.rail,
                  rail ? styles.railFixed : null,
                  twoUp ? styles.railTwoUp : null,
                ]}
              >
                <View style={twoUp ? styles.railItem : null}>
                  <CanteenBreakdown
                    rows={byCanteen.data}
                    error={byCanteen.error}
                    onRetry={() => byCanteen.refetch()}
                  />
                </View>
                <View style={twoUp ? styles.railItem : null}>
                  <CampusImpactCard totals={campusSummary.data} onBrowse={browse} />
                </View>
              </View>
            </View>
          </View>
        )}
      </View>

      <GoalSheet
        visible={goalOpen}
        goal={goalValue}
        value={goalDraft}
        saving={goalMutation.isPending}
        error={goalMutation.error}
        onChange={setGoalDraft}
        onClose={closeGoal}
        onSave={(portions) => goalMutation.mutate(portions)}
      />
    </Screen>
  );
}

/** First load: the hero and this week, so the page keeps its shape while the RPCs settle. */
function ImpactSkeleton() {
  const styles = useStyles();
  return (
    <View style={styles.stack} aria-hidden>
      <Skeleton height={196} radius="lg" />
      <Skeleton height={286} radius="lg" />
      <Skeleton height={96} radius="lg" />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  body: {
    paddingHorizontal: t.layout.gutter,
    paddingBottom: t.spacing.xxl,
  },
  stack: { gap: t.spacing.xl },
  columns: { gap: t.spacing.xl },
  columnsRail: { flexDirection: 'row', alignItems: 'flex-start' },
  main: { flex: 1, minWidth: 0, gap: t.spacing.xl },
  rail: { gap: t.spacing.xl },
  railFixed: { width: t.layout.impactRailWidth, flexShrink: 0 },
  railTwoUp: { flexDirection: 'row', alignItems: 'stretch' },
  railItem: { flex: 1, minWidth: 0 },
}));
