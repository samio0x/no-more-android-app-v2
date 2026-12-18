export interface ReminderSettings {
  enabled: boolean;
  timeHHMM: string; // 24h "HH:MM", e.g. "21:30"
  lastFiredDateKey: string;
}

export interface ExerciseReminderContext {
  totalWorkouts?: number;
  completedWorkouts?: number;
  nextExerciseTitle?: string;
  activeStreakDays?: number;
}

export function defaultReminderSettings(): ReminderSettings {
  return {
    enabled: false,
    timeHHMM: '21:30',
    lastFiredDateKey: '',
  };
}

export function normalizeReminderTime(input: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(input.trim());
  if (!match) return '21:30';
  const hh = Math.min(23, Math.max(0, Number(match[1])));
  const mm = Math.min(59, Math.max(0, Number(match[2])));
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function shouldTriggerReminder(
  settings: ReminderSettings,
  nowMs: number,
  todayKey: string,
  checkedInToday: boolean,
  exerciseCtx?: ExerciseReminderContext
): boolean {
  if (!settings.enabled) return false;
  if (settings.lastFiredDateKey === todayKey) return false;

  const totalWorkouts = exerciseCtx?.totalWorkouts ?? 0;
  const completedWorkouts = exerciseCtx?.completedWorkouts ?? 0;
  if (totalWorkouts > 0) {
    // Only remind if exercises are still unfinished today
    if (completedWorkouts >= totalWorkouts) return false;
  } else if (checkedInToday) {
    return false;
  }

  const normalized = normalizeReminderTime(settings.timeHHMM);
  const [hhStr, mmStr] = normalized.split(':');
  const targetMinutes = Number(hhStr) * 60 + Number(mmStr);

  const now = new Date(nowMs);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  return currentMinutes >= targetMinutes;
}

export function computeNextReminderDate(
  timeHHMM: string,
  nowMs: number = Date.now(),
  skipToday: boolean = false
): Date {
  const normalized = normalizeReminderTime(timeHHMM);
  const [hhStr, mmStr] = normalized.split(':');
  const target = new Date(nowMs);
  target.setHours(Number(hhStr), Number(mmStr), 0, 0);

  if (skipToday || target.getTime() <= nowMs) {
    target.setDate(target.getDate() + 1);
  }
  return target;
}

export function buildExerciseReminderContent({
  remainingWorkouts,
  totalWorkouts,
  nextExerciseTitle,
  activeStreakDays,
}: {
  remainingWorkouts: number;
  totalWorkouts: number;
  nextExerciseTitle?: string;
  activeStreakDays: number;
}): { title: string; body: string } {
  const streakLabel = `${activeStreakDays}-day streak`;
  if (totalWorkouts === 0) {
    return {
      title: 'No More · Daily Exercise Reminder',
      body: `Create your daily exercises and keep your ${streakLabel} alive.`,
    };
  }
  if (remainingWorkouts <= 0) {
    return {
      title: 'No More · Routine Complete',
      body: `All ${totalWorkouts} exercises done today! Your next daily session is scheduled.`,
    };
  }

  const plural = remainingWorkouts === 1 ? 'exercise' : 'exercises';
  const nextPart = nextExerciseTitle ? ` (start with ${nextExerciseTitle})` : '';
  return {
    title: 'No More · Time to Train',
    body: `${remainingWorkouts} ${plural} left today${nextPart}. Protect your ${streakLabel}!`,
  };
}

export function formatReminderTimeLabel(timeHHMM: string): string {
  const normalized = normalizeReminderTime(timeHHMM);
  const [hhStr, mmStr] = normalized.split(':');
  const hh = Number(hhStr);
  const period = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${mmStr} ${period}`;
}
