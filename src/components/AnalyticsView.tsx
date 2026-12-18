import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, ClipboardCheck, Flame } from 'lucide-react';
import type { DailyCheckIn, WorkoutStreakSummary } from '../lib/checkinEngine';
import {
  ANALYTICS_RANGE_OPTIONS,
  buildAnalyticsSeries,
  computeAnalyticsOverview,
  type AnalyticsDayPoint,
  type AnalyticsRangeDays,
} from '../lib/analyticsEngine';
import { daysUntilNextDifficultyTier } from '../lib/workoutScaling';
import { UrgeMoodHeatmap } from './UrgeMoodHeatmap';

interface AnalyticsViewProps {
  checkIns: DailyCheckIn[];
  workoutSummary: WorkoutStreakSummary;
  onOpenCheckIn: () => void;
  onBackToCoach?: () => void;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: AnalyticsDayPoint }>;
  metric: 'workouts' | 'urge' | 'xp';
}

function ChartTooltip({ active, payload, metric }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-xl bg-white dark:bg-[#161719] border border-slate-200 dark:border-neutral-700 px-3 py-2 shadow-lg text-xs font-mono tabular-nums text-slate-900 dark:text-white space-y-0.5">
      <p className="font-sans font-semibold text-slate-700 dark:text-neutral-200">
        {point.label}
      </p>
      {metric === 'workouts' && (
        <>
          <p className="text-teal-600 dark:text-teal-400">
            {point.workoutsDone} {point.workoutsDone === 1 ? 'exercise' : 'exercises'}
          </p>
          <p className="text-slate-500 dark:text-neutral-400">
            {point.workoutMinutes}m active
          </p>
        </>
      )}
      {metric === 'urge' && (
        <>
          <p className="text-amber-600 dark:text-amber-400">
            {point.urgeLevel !== null ? `Urge ${point.urgeLevel}/5` : 'No check-in'}
          </p>
          {point.mood && (
            <p className="text-slate-500 dark:text-neutral-400 font-sans">
              Mood: {point.mood}
            </p>
          )}
        </>
      )}
      {metric === 'xp' && (
        <>
          <p className="text-emerald-600 dark:text-emerald-400">
            {point.cumulativeXp} Total XP
          </p>
          <p className="text-slate-500 dark:text-neutral-400">
            +{point.dailyXp} XP earned
          </p>
        </>
      )}
    </div>
  );
}

export function AnalyticsView({
  checkIns,
  workoutSummary,
  onOpenCheckIn,
  onBackToCoach,
}: AnalyticsViewProps) {
  const [rangeDays, setRangeDays] = useState<AnalyticsRangeDays>(7);

  const series = buildAnalyticsSeries(checkIns, rangeDays);
  const overview = computeAnalyticsOverview(checkIns, rangeDays);
  const scalingStatus = daysUntilNextDifficultyTier(
    workoutSummary.activeStreakDays,
    workoutSummary.workoutStreakDays
  );

  const tickInterval = rangeDays === 7 ? 0 : rangeDays === 14 ? 2 : 5;

  return (
    <div data-testid="analytics-view" className="space-y-4 pb-3">
      {onBackToCoach && (
        <button
          type="button"
          onClick={onBackToCoach}
          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1.5 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to AI Coach
        </button>
      )}
      {/* Header Row + Range Switcher */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Progress Analytics
          </h1>
          <p className="text-xs text-slate-500 dark:text-neutral-400">
            Workout consistency, urge trends &amp; XP growth
          </p>
        </div>

        <div
          role="group"
          aria-label="Analytics time range"
          className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-slate-200/80 dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 shrink-0"
        >
          {ANALYTICS_RANGE_OPTIONS.map((days) => {
            const active = rangeDays === days;
            return (
              <button
                key={days}
                type="button"
                aria-pressed={active}
                onClick={() => setRangeDays(days)}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-mono font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#084E53] text-white'
                    : 'text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {days}D
              </button>
            );
          })}
        </div>
      </div>

      {/* Auto-Scaled Workout Difficulty Tier Card */}
      <section
        data-testid="analytics-difficulty-tier"
        className="rounded-2xl bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 px-4 py-3 flex items-center justify-between gap-3"
      >
        <div className="min-w-0 space-y-0.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
            Auto-Scaled Workout Difficulty
          </p>
          <p className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>
              Tier {scalingStatus.tier.level} · {scalingStatus.tier.name}
            </span>
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="font-mono tabular-nums text-xs font-bold text-teal-600 dark:text-teal-400">
            {scalingStatus.tier.intensityLabel}
          </p>
          <p className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-neutral-400">
            {scalingStatus.daysRemaining !== null && scalingStatus.nextTierName
              ? `${scalingStatus.daysRemaining}d to ${scalingStatus.nextTierName}`
              : 'Max tier unlocked'}
          </p>
        </div>
      </section>

      {/* Empty State when no check-ins exist */}
      {checkIns.length === 0 ? (
        <section className="rounded-2xl bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 p-6 text-center space-y-3">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            No Activity Logged Yet
          </h2>
          <p className="text-xs text-slate-600 dark:text-neutral-300 max-w-xs mx-auto leading-relaxed">
            Complete a workout or log your first Daily Check-In to chart your
            consistency, urge level, and XP growth.
          </p>
          <button
            type="button"
            onClick={onOpenCheckIn}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#084E53] hover:bg-[#0B666C] text-white text-xs font-semibold inline-flex items-center gap-2"
          >
            <ClipboardCheck className="w-4 h-4" />
            Log First Check-In
          </button>
        </section>
      ) : (
        <>
          {/* Summary KPI Strip */}
          <section
            aria-label="Analytics summary"
            className="rounded-2xl bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 grid grid-cols-3 divide-x divide-slate-200 dark:divide-neutral-800"
          >
            <div className="p-3 space-y-0.5">
              <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                Consistency
              </p>
              <p className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                {overview.consistencyPct}%
              </p>
              <p className="text-[11px] font-mono tabular-nums text-teal-600 dark:text-teal-400">
                {overview.workoutDays}/{overview.rangeDays} days
              </p>
            </div>

            <div className="p-3 space-y-0.5">
              <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                Avg Urge
              </p>
              <p className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                {overview.avgUrge !== null ? `${overview.avgUrge}/5` : '—'}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-amber-600 dark:text-amber-400">
                {overview.urgeDelta !== null
                  ? overview.urgeDelta <= 0
                    ? `${overview.urgeDelta} trend`
                    : `+${overview.urgeDelta} trend`
                  : `${overview.loggedEntriesCount} logs`}
              </p>
            </div>

            <div className="p-3 space-y-0.5">
              <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                {rangeDays}D XP
              </p>
              <p className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                +{overview.xpGainedInRange}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                Lv.{workoutSummary.level} · {workoutSummary.totalXp}
              </p>
            </div>
          </section>

          {/* Chart 1: Workout Consistency */}
          <section
            data-testid="chart-workout-consistency"
            className="rounded-2xl bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 p-4 space-y-3"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Workout Consistency
              </h2>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-neutral-400">
                {overview.totalWindowWorkouts} exercises · {overview.totalWindowMinutes}m
              </span>
            </div>

            <div className="h-[175px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={series}
                  margin={{ top: 6, right: 6, left: -24, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#334155"
                    strokeOpacity={0.25}
                  />
                  <XAxis
                    dataKey="label"
                    interval={tickInterval}
                    tick={{ fontSize: 10, fill: '#94A3B8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 10, fill: '#94A3B8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(20, 184, 166, 0.08)' }}
                    content={<ChartTooltip metric="workouts" />}
                  />
                  <Bar
                    dataKey="workoutsDone"
                    name="Exercises"
                    fill="#14B8A6"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Chart 2: Urge Trends */}
          <section
            data-testid="chart-urge-trends"
            className="rounded-2xl bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 p-4 space-y-3"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Urge Trends
              </h2>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-neutral-400">
                Scale 1 (Calm) – 5 (Intense)
              </span>
            </div>

            <div className="h-[175px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={series}
                  margin={{ top: 8, right: 20, left: -24, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#334155"
                    strokeOpacity={0.25}
                  />
                  <XAxis
                    dataKey="label"
                    interval={tickInterval}
                    padding={{ left: 6, right: 6 }}
                    tick={{ fontSize: 10, fill: '#94A3B8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[1, 5]}
                    ticks={[1, 2, 3, 4, 5]}
                    allowDecimals={false}
                    tick={{ fontSize: 10, fill: '#94A3B8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ReferenceLine
                    y={3}
                    stroke="#F59E0B"
                    strokeDasharray="4 4"
                    strokeOpacity={0.45}
                  />
                  <Tooltip content={<ChartTooltip metric="urge" />} />
                  <Line
                    type="monotone"
                    dataKey="urgeLevel"
                    name="Urge"
                    stroke="#F59E0B"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#F59E0B', strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: '#FBBF24' }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Chart 3: Weekly Urge & Mood Heatmap */}
          <UrgeMoodHeatmap checkIns={checkIns} rangeDays={rangeDays} />

          {/* Chart 4: XP Growth Over Time */}
          <section
            data-testid="chart-xp-growth"
            className="rounded-2xl bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 p-4 space-y-3"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                XP Growth Over Time
              </h2>
              <span className="text-[11px] font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {workoutSummary.totalXp} Total XP
              </span>
            </div>

            <div className="h-[185px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={series}
                  margin={{ top: 8, right: 20, left: -14, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="nomoreXpGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#334155"
                    strokeOpacity={0.25}
                  />
                  <XAxis
                    dataKey="label"
                    interval={tickInterval}
                    padding={{ left: 6, right: 6 }}
                    tick={{ fontSize: 10, fill: '#94A3B8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 10, fill: '#94A3B8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<ChartTooltip metric="xp" />} />
                  <Area
                    type="monotone"
                    dataKey="cumulativeXp"
                    name="Total XP"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    fill="url(#nomoreXpGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          <button
            type="button"
            onClick={onOpenCheckIn}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#084E53] hover:bg-[#0B666C] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <ClipboardCheck className="w-4 h-4" />
            {workoutSummary.checkedInToday
              ? 'Update Today’s Check-In'
              : 'Log Today’s Check-In'}
          </button>
        </>
      )}
    </div>
  );
}
