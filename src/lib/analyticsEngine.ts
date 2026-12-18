import {
  DEFAULT_LESSON_XP,
  shiftDateKey,
  toLocalDateKey,
  type CheckInMood,
  type DailyCheckIn,
} from './checkinEngine';

export type AnalyticsRangeDays = 7 | 14 | 30;

export const ANALYTICS_RANGE_OPTIONS: readonly AnalyticsRangeDays[] = [7, 14, 30];

export interface AnalyticsDayPoint {
  dateKey: string;
  label: string;
  workoutsDone: number;
  workoutMinutes: number;
  urgeLevel: number | null;
  mood: CheckInMood | null;
  lessonDone: boolean;
  dailyXp: number;
  cumulativeXp: number;
  hasWorkout: boolean;
  hasCheckIn: boolean;
}

export interface AnalyticsOverview {
  rangeDays: AnalyticsRangeDays;
  workoutDays: number;
  consistencyPct: number;
  totalWindowWorkouts: number;
  totalWindowMinutes: number;
  avgUrge: number | null;
  urgeDelta: number | null;
  xpGainedInRange: number;
  totalXp: number;
  loggedEntriesCount: number;
}

export function calculateEntryXp(entry: DailyCheckIn): number {
  const workouts = Math.max(0, Math.floor(entry.workoutsDone));
  const seconds = Math.max(0, Math.floor(entry.workoutSeconds ?? 0));
  const exerciseXp = workouts * 25;
  const timeXp = Math.floor(seconds / 6);
  const lessonXp = entry.lessonDone ? DEFAULT_LESSON_XP : 0;
  const checkInXp = 20;
  return exerciseXp + timeXp + lessonXp + checkInXp;
}

function formatShortDateLabel(dateKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey;
  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const monthIdx = Math.max(0, Math.min(11, Number(match[2]) - 1));
  return `${monthNames[monthIdx]} ${Number(match[3])}`;
}

export function buildAnalyticsSeries(
  checkIns: DailyCheckIn[],
  rangeDays: AnalyticsRangeDays = 7,
  nowMs: number = Date.now()
): AnalyticsDayPoint[] {
  const todayKey = toLocalDateKey(nowMs);
  const startKey = shiftDateKey(todayKey, -(rangeDays - 1));

  const byDate = new Map<string, DailyCheckIn>();
  let baselineXpBeforeWindow = 0;

  for (const item of checkIns) {
    byDate.set(item.dateKey, item);
  }

  for (const item of byDate.values()) {
    if (item.dateKey < startKey) {
      baselineXpBeforeWindow += calculateEntryXp(item);
    }
  }

  const points: AnalyticsDayPoint[] = [];
  let runningXp = baselineXpBeforeWindow;

  for (let offset = -(rangeDays - 1); offset <= 0; offset++) {
    const dateKey = shiftDateKey(todayKey, offset);
    const entry = byDate.get(dateKey);
    const dailyXp = entry ? calculateEntryXp(entry) : 0;
    runningXp += dailyXp;

    const workoutsDone = entry ? Math.max(0, Math.floor(entry.workoutsDone)) : 0;
    const seconds = entry ? Math.max(0, Math.floor(entry.workoutSeconds ?? 0)) : 0;

    points.push({
      dateKey,
      label: formatShortDateLabel(dateKey),
      workoutsDone,
      workoutMinutes: Number((seconds / 60).toFixed(1)),
      urgeLevel: entry ? entry.urgeLevel : null,
      mood: entry ? entry.mood : null,
      lessonDone: Boolean(entry?.lessonDone),
      dailyXp,
      cumulativeXp: runningXp,
      hasWorkout: workoutsDone > 0,
      hasCheckIn: Boolean(entry),
    });
  }

  return points;
}

export function computeAnalyticsOverview(
  checkIns: DailyCheckIn[],
  rangeDays: AnalyticsRangeDays = 7,
  nowMs: number = Date.now()
): AnalyticsOverview {
  const series = buildAnalyticsSeries(checkIns, rangeDays, nowMs);

  let workoutDays = 0;
  let totalWindowWorkouts = 0;
  let totalWindowMinutes = 0;
  let xpGainedInRange = 0;
  const urgeSamples: number[] = [];

  for (const p of series) {
    if (p.hasWorkout) workoutDays += 1;
    totalWindowWorkouts += p.workoutsDone;
    totalWindowMinutes += p.workoutMinutes;
    xpGainedInRange += p.dailyXp;
    if (p.urgeLevel !== null) {
      urgeSamples.push(p.urgeLevel);
    }
  }

  const consistencyPct = Math.round((workoutDays / rangeDays) * 100);
  const avgUrge =
    urgeSamples.length > 0
      ? Number(
          (
            urgeSamples.reduce((sum, u) => sum + u, 0) / urgeSamples.length
          ).toFixed(1)
        )
      : null;

  let urgeDelta: number | null = null;
  if (urgeSamples.length >= 2) {
    const mid = Math.floor(urgeSamples.length / 2);
    const earlier = urgeSamples.slice(0, mid);
    const later = urgeSamples.slice(mid);
    const avgEarlier = earlier.reduce((s, v) => s + v, 0) / earlier.length;
    const avgLater = later.reduce((s, v) => s + v, 0) / later.length;
    urgeDelta = Number((avgLater - avgEarlier).toFixed(1));
  }

  const totalXp =
    series.length > 0 ? series[series.length - 1].cumulativeXp : 0;

  return {
    rangeDays,
    workoutDays,
    consistencyPct,
    totalWindowWorkouts,
    totalWindowMinutes: Number(totalWindowMinutes.toFixed(1)),
    avgUrge,
    urgeDelta,
    xpGainedInRange,
    totalXp,
    loggedEntriesCount: urgeSamples.length,
  };
}

export const HEATMAP_WEEKDAYS = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
] as const;

export type HeatmapWeekday = (typeof HEATMAP_WEEKDAYS)[number];

export interface HeatmapTimeSlotDef {
  id: 'morning' | 'afternoon' | 'evening' | 'night';
  label: string;
  shortLabel: string;
  hoursLabel: string;
}

export const HEATMAP_TIME_SLOTS: readonly HeatmapTimeSlotDef[] = [
  { id: 'morning', label: 'Morning', shortLabel: 'AM', hoursLabel: '5a–12p' },
  { id: 'afternoon', label: 'Afternoon', shortLabel: 'PM', hoursLabel: '12p–5p' },
  { id: 'evening', label: 'Evening', shortLabel: 'Eve', hoursLabel: '5p–9p' },
  { id: 'night', label: 'Night', shortLabel: 'Ngt', hoursLabel: '9p–5a' },
] as const;

export type HeatmapTimeSlotId = HeatmapTimeSlotDef['id'];

export interface HeatmapCell {
  id: string;
  weekdayIndex: number; // 0 = Mon .. 6 = Sun
  weekdayLabel: HeatmapWeekday;
  slotId: HeatmapTimeSlotId;
  slotLabel: string;
  hoursLabel: string;
  count: number;
  avgUrge: number | null;
  maxUrge: number | null;
  dominantMood: CheckInMood | null;
  moodCounts: Partial<Record<CheckInMood, number>>;
}

export interface HeatmapInsight {
  peakDay: { label: HeatmapWeekday; avgUrge: number; count: number } | null;
  peakSlot: {
    id: HeatmapTimeSlotId;
    label: string;
    hoursLabel: string;
    avgUrge: number;
    count: number;
  } | null;
  totalLoggedInWindow: number;
  highRiskCellCount: number; // avgUrge >= 4
  topMood: { mood: CheckInMood; count: number } | null;
}

export interface WeeklyUrgeMoodHeatmap {
  cells: HeatmapCell[];
  rows: HeatmapCell[][]; // [slotIndex][weekdayIndex]
  insight: HeatmapInsight;
}

export function getWeekdayIndexFromDateKey(dateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return 0;
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  // Convert JS Sun=0..Sat=6 into Mon=0..Sun=6
  return (dt.getDay() + 6) % 7;
}

export function getTimeSlotIdFromTimestamp(ms: number): HeatmapTimeSlotId {
  const hour = new Date(ms).getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

function resolveDominantMood(
  moodCounts: Partial<Record<CheckInMood, number>>
): CheckInMood | null {
  let bestMood: CheckInMood | null = null;
  let bestCount = 0;
  for (const [mood, count] of Object.entries(moodCounts)) {
    const n = count ?? 0;
    if (n > bestCount) {
      bestCount = n;
      bestMood = mood as CheckInMood;
    }
  }
  return bestMood;
}

export function buildWeeklyUrgeMoodHeatmap(
  checkIns: DailyCheckIn[],
  rangeDays: AnalyticsRangeDays = 7,
  nowMs: number = Date.now()
): WeeklyUrgeMoodHeatmap {
  const todayKey = toLocalDateKey(nowMs);
  const startKey = shiftDateKey(todayKey, -(rangeDays - 1));

  const windowEntries = checkIns.filter(
    (entry) => entry.dateKey >= startKey && entry.dateKey <= todayKey
  );

  interface Accumulator {
    urgeSum: number;
    maxUrge: number;
    count: number;
    moodCounts: Partial<Record<CheckInMood, number>>;
  }

  const cellBuckets = new Map<string, Accumulator>();
  const dayBuckets: Array<{ urgeSum: number; count: number }> =
    HEATMAP_WEEKDAYS.map(() => ({ urgeSum: 0, count: 0 }));
  const slotBuckets: Array<{ urgeSum: number; count: number }> =
    HEATMAP_TIME_SLOTS.map(() => ({ urgeSum: 0, count: 0 }));
  const overallMoodCounts: Partial<Record<CheckInMood, number>> = {};

  for (const entry of windowEntries) {
    const weekdayIdx = getWeekdayIndexFromDateKey(entry.dateKey);
    const ts = Number.isFinite(entry.updatedAtMs) && entry.updatedAtMs > 0
      ? entry.updatedAtMs
      : entry.createdAtMs;
    const slotId = getTimeSlotIdFromTimestamp(ts);
    const slotIdx = HEATMAP_TIME_SLOTS.findIndex((s) => s.id === slotId);
    const key = `${weekdayIdx}_${slotId}`;

    const acc = cellBuckets.get(key) ?? {
      urgeSum: 0,
      maxUrge: 0,
      count: 0,
      moodCounts: {},
    };
    const urge = Math.min(5, Math.max(1, Number(entry.urgeLevel) || 1));
    acc.urgeSum += urge;
    acc.maxUrge = Math.max(acc.maxUrge, urge);
    acc.count += 1;
    acc.moodCounts[entry.mood] = (acc.moodCounts[entry.mood] ?? 0) + 1;
    cellBuckets.set(key, acc);

    dayBuckets[weekdayIdx].urgeSum += urge;
    dayBuckets[weekdayIdx].count += 1;
    if (slotIdx >= 0) {
      slotBuckets[slotIdx].urgeSum += urge;
      slotBuckets[slotIdx].count += 1;
    }
    overallMoodCounts[entry.mood] = (overallMoodCounts[entry.mood] ?? 0) + 1;
  }

  const rows: HeatmapCell[][] = [];
  const cells: HeatmapCell[] = [];
  let highRiskCellCount = 0;

  for (const slot of HEATMAP_TIME_SLOTS) {
    const row: HeatmapCell[] = [];
    for (let wIdx = 0; wIdx < HEATMAP_WEEKDAYS.length; wIdx++) {
      const weekdayLabel = HEATMAP_WEEKDAYS[wIdx];
      const key = `${wIdx}_${slot.id}`;
      const acc = cellBuckets.get(key);
      const avgUrge =
        acc && acc.count > 0
          ? Number((acc.urgeSum / acc.count).toFixed(1))
          : null;
      if (avgUrge !== null && avgUrge >= 4) {
        highRiskCellCount += 1;
      }

      const cell: HeatmapCell = {
        id: key,
        weekdayIndex: wIdx,
        weekdayLabel,
        slotId: slot.id,
        slotLabel: slot.label,
        hoursLabel: slot.hoursLabel,
        count: acc?.count ?? 0,
        avgUrge,
        maxUrge: acc && acc.count > 0 ? acc.maxUrge : null,
        dominantMood: acc ? resolveDominantMood(acc.moodCounts) : null,
        moodCounts: acc?.moodCounts ?? {},
      };
      row.push(cell);
      cells.push(cell);
    }
    rows.push(row);
  }

  let peakDay: HeatmapInsight['peakDay'] = null;
  for (let i = 0; i < HEATMAP_WEEKDAYS.length; i++) {
    const b = dayBuckets[i];
    if (b.count === 0) continue;
    const avg = Number((b.urgeSum / b.count).toFixed(1));
    if (
      !peakDay ||
      avg > peakDay.avgUrge ||
      (avg === peakDay.avgUrge && b.count > peakDay.count)
    ) {
      peakDay = { label: HEATMAP_WEEKDAYS[i], avgUrge: avg, count: b.count };
    }
  }

  let peakSlot: HeatmapInsight['peakSlot'] = null;
  for (let i = 0; i < HEATMAP_TIME_SLOTS.length; i++) {
    const b = slotBuckets[i];
    if (b.count === 0) continue;
    const avg = Number((b.urgeSum / b.count).toFixed(1));
    if (
      !peakSlot ||
      avg > peakSlot.avgUrge ||
      (avg === peakSlot.avgUrge && b.count > peakSlot.count)
    ) {
      peakSlot = {
        id: HEATMAP_TIME_SLOTS[i].id,
        label: HEATMAP_TIME_SLOTS[i].label,
        hoursLabel: HEATMAP_TIME_SLOTS[i].hoursLabel,
        avgUrge: avg,
        count: b.count,
      };
    }
  }

  const topMoodName = resolveDominantMood(overallMoodCounts);
  const topMood = topMoodName
    ? { mood: topMoodName, count: overallMoodCounts[topMoodName] ?? 0 }
    : null;

  return {
    cells,
    rows,
    insight: {
      peakDay,
      peakSlot,
      totalLoggedInWindow: windowEntries.length,
      highRiskCellCount,
      topMood,
    },
  };
}
