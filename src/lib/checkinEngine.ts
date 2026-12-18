export const CHECKIN_MOODS = [
  'Locked In',
  'Calm',
  'Restless',
  'Stressed',
  'Tired',
] as const;

export type CheckInMood = (typeof CHECKIN_MOODS)[number];

export const MAX_CHECKIN_NOTE_LENGTH = 240;
export const XP_PER_LEVEL = 250;
export const DEFAULT_LESSON_XP = 50;

export interface DailyCheckIn {
  id: string; // YYYY-MM-DD
  dateKey: string; // YYYY-MM-DD
  urgeLevel: number; // 1 (none) to 5 (very high)
  mood: CheckInMood;
  workoutsDone: number;
  workoutSeconds: number;
  lessonDone: boolean;
  note: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface WorkoutStreakSummary {
  activeStreakDays: number;
  workoutStreakDays: number;
  workoutsToday: number;
  workoutSecondsToday: number;
  totalWorkoutsCompleted: number;
  totalWorkoutSeconds: number;
  lessonsCompleted: number;
  lessonDoneToday: boolean;
  totalXp: number;
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  checkedInToday: boolean;
  recentAvgUrge: number | null;
}

export function formatDurationCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe === 0) return '0m';
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  if (mins > 0) {
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  }
  return `${secs}s`;
}

export function toLocalDateKey(ms: number = Date.now()): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return toLocalDateKey();
  const dt = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]) + deltaDays
  );
  return toLocalDateKey(dt.getTime());
}

export function normalizeCheckInMood(input: unknown): CheckInMood {
  const raw = String(input ?? '').trim();
  const found = CHECKIN_MOODS.find(
    (m) => m.toLowerCase() === raw.toLowerCase()
  );
  return found ?? 'Calm';
}

export function computeWorkoutStreakSummary(
  checkIns: DailyCheckIn[],
  nowMs: number = Date.now()
): WorkoutStreakSummary {
  const todayKey = toLocalDateKey(nowMs);
  const yesterdayKey = shiftDateKey(todayKey, -1);

  const byDate = new Map<string, DailyCheckIn>();
  let totalWorkoutsCompleted = 0;
  let totalWorkoutSeconds = 0;
  let lessonsCompleted = 0;

  for (const item of checkIns) {
    byDate.set(item.dateKey, item);
    totalWorkoutsCompleted += Math.max(0, Math.floor(item.workoutsDone));
    totalWorkoutSeconds += Math.max(0, Math.floor(item.workoutSeconds ?? 0));
    if (item.lessonDone) {
      lessonsCompleted += 1;
    }
  }

  const todayEntry = byDate.get(todayKey);
  const workoutsToday = todayEntry
    ? Math.max(0, Math.floor(todayEntry.workoutsDone))
    : 0;
  const workoutSecondsToday = todayEntry
    ? Math.max(0, Math.floor(todayEntry.workoutSeconds ?? 0))
    : 0;
  const lessonDoneToday = Boolean(todayEntry?.lessonDone);
  const checkedInToday = Boolean(todayEntry);

  // Active daily streak counts consecutive days with any completed workout, lesson, or check-in
  // starting from today (if logged today) or yesterday (grace before day ends).
  let activeCursorKey = checkedInToday ? todayKey : yesterdayKey;
  let activeStreakDays = 0;

  for (let i = 0; i < 400; i++) {
    if (!byDate.has(activeCursorKey)) break;
    activeStreakDays += 1;
    activeCursorKey = shiftDateKey(activeCursorKey, -1);
  }

  // Workout streak counts consecutive days with workoutsDone > 0
  let cursorKey = workoutsToday > 0 ? todayKey : yesterdayKey;
  let workoutStreakDays = 0;

  for (let i = 0; i < 400; i++) {
    const entry = byDate.get(cursorKey);
    if (!entry || entry.workoutsDone <= 0) break;
    workoutStreakDays += 1;
    cursorKey = shiftDateKey(cursorKey, -1);
  }

  const sortedRecent = [...checkIns]
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .slice(0, 7);
  const recentAvgUrge =
    sortedRecent.length > 0
      ? Number(
          (
            sortedRecent.reduce((sum, c) => sum + c.urgeLevel, 0) /
            sortedRecent.length
          ).toFixed(1)
        )
      : null;

  const exerciseXp = totalWorkoutsCompleted * 25;
  const timeXp = Math.floor(totalWorkoutSeconds / 6);
  const lessonXp = lessonsCompleted * DEFAULT_LESSON_XP;
  const checkInXp = checkIns.length * 20;
  const totalXp = exerciseXp + timeXp + lessonXp + checkInXp;
  const level = Math.floor(totalXp / XP_PER_LEVEL) + 1;
  const xpIntoLevel = totalXp % XP_PER_LEVEL;

  return {
    activeStreakDays,
    workoutStreakDays,
    workoutsToday,
    workoutSecondsToday,
    totalWorkoutsCompleted,
    totalWorkoutSeconds,
    lessonsCompleted,
    lessonDoneToday,
    totalXp,
    level,
    xpIntoLevel,
    xpForNextLevel: XP_PER_LEVEL,
    checkedInToday,
    recentAvgUrge,
  };
}

export function recordWorkoutSessionCheckIn(
  checkIns: DailyCheckIn[],
  exercisesCompleted: number,
  elapsedSeconds: number = 0,
  nowMs: number = Date.now()
): { nextCheckIns: DailyCheckIn[]; updatedEntry: DailyCheckIn } {
  const incrementBy = Math.max(1, Math.min(20, Math.round(exercisesCompleted)));
  const addedSeconds = Math.max(0, Math.min(14400, Math.round(elapsedSeconds)));
  const dateKey = toLocalDateKey(nowMs);
  const existing = checkIns.find((c) => c.dateKey === dateKey);

  const updatedEntry: DailyCheckIn = existing
    ? {
        ...existing,
        workoutsDone: Math.min(50, existing.workoutsDone + incrementBy),
        workoutSeconds: Math.min(
          14400,
          (existing.workoutSeconds ?? 0) + addedSeconds
        ),
        updatedAtMs: nowMs,
      }
    : {
        id: dateKey,
        dateKey,
        urgeLevel: 1,
        mood: 'Locked In',
        workoutsDone: Math.min(50, incrementBy),
        workoutSeconds: addedSeconds,
        lessonDone: false,
        note: 'Completed guided AI workout session.',
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      };

  const others = checkIns.filter((c) => c.dateKey !== dateKey);
  const nextCheckIns = [updatedEntry, ...others].sort((a, b) =>
    b.dateKey.localeCompare(a.dateKey)
  );
  return { nextCheckIns, updatedEntry };
}

export function toggleLessonCompletionCheckIn(
  checkIns: DailyCheckIn[],
  completed: boolean,
  nowMs: number = Date.now()
): { nextCheckIns: DailyCheckIn[]; updatedEntry: DailyCheckIn } {
  const dateKey = toLocalDateKey(nowMs);
  const existing = checkIns.find((c) => c.dateKey === dateKey);

  const updatedEntry: DailyCheckIn = existing
    ? {
        ...existing,
        lessonDone: completed,
        updatedAtMs: nowMs,
      }
    : {
        id: dateKey,
        dateKey,
        urgeLevel: 1,
        mood: 'Locked In',
        workoutsDone: 0,
        workoutSeconds: 0,
        lessonDone: completed,
        note: completed ? 'Completed daily Top Challenger lesson.' : '',
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      };

  const others = checkIns.filter((c) => c.dateKey !== dateKey);
  const nextCheckIns = [updatedEntry, ...others].sort((a, b) =>
    b.dateKey.localeCompare(a.dateKey)
  );
  return { nextCheckIns, updatedEntry };
}

export function upsertDailyCheckIn(
  checkIns: DailyCheckIn[],
  input: {
    urgeLevel: number;
    mood: string;
    note: string;
    dateKey?: string;
  },
  nowMs: number = Date.now()
): {
  valid: boolean;
  error?: string;
  nextCheckIns: DailyCheckIn[];
  updatedEntry?: DailyCheckIn;
} {
  const urge = Math.round(Number(input.urgeLevel));
  if (!Number.isFinite(urge) || urge < 1 || urge > 5) {
    return {
      valid: false,
      error: 'Select an urge level from 1 to 5.',
      nextCheckIns: checkIns,
    };
  }

  const cleanNote = String(input.note ?? '')
    .trim()
    .slice(0, MAX_CHECKIN_NOTE_LENGTH);
  const mood = normalizeCheckInMood(input.mood);
  const dateKey =
    input.dateKey && /^\d{4}-\d{2}-\d{2}$/.test(input.dateKey)
      ? input.dateKey
      : toLocalDateKey(nowMs);

  const existing = checkIns.find((c) => c.dateKey === dateKey);
  const updatedEntry: DailyCheckIn = existing
    ? {
        ...existing,
        urgeLevel: urge,
        mood,
        note: cleanNote,
        updatedAtMs: nowMs,
      }
    : {
        id: dateKey,
        dateKey,
        urgeLevel: urge,
        mood,
        workoutsDone: 0,
        workoutSeconds: 0,
        lessonDone: false,
        note: cleanNote,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      };

  const others = checkIns.filter((c) => c.dateKey !== dateKey);
  const nextCheckIns = [updatedEntry, ...others].sort((a, b) =>
    b.dateKey.localeCompare(a.dateKey)
  );

  return {
    valid: true,
    nextCheckIns,
    updatedEntry,
  };
}
