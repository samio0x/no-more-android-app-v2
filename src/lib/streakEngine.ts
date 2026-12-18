import { RANK_MILESTONES, RankMilestone } from './ranks';

export const RELAPSE_TRIGGERS = [
  'Nightfall',
  'Watched Corn',
  'Late Night Scrolling',
  'Boredom',
  'Stress / Anxiety',
  'Social Media',
  'Loneliness',
] as const;

export type RelapseTrigger = (typeof RELAPSE_TRIGGERS)[number];

export interface TrackerState {
  currentStreakStartMs: number;
  bestStreakHours: number;
  totalRelapses: number;
}

export interface StreakRecordItem {
  id: string;
  startedAtMs: number;
  endedAtMs: number;
  durationHours: number;
  rankTitle: string;
  trigger: string;
  createdAtMs: number;
}

export interface RelapseLogItem {
  id: string;
  trigger: string;
  note: string;
  streakDaysAtTime: number;
  createdAtMs: number;
}

export interface ElapsedBreakdown {
  totalMs: number;
  totalHours: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export interface RankProgress {
  current: RankMilestone;
  next: RankMilestone | null;
  progressPct: number;
  hoursToNext: number;
}

export const MAX_NOTE_LENGTH = 500;
export const MAX_TRIGGER_LENGTH = 60;

export function computeElapsedBreakdown(startMs: number, nowMs: number): ElapsedBreakdown {
  const safeDiff = Math.max(0, nowMs - startMs);
  const totalSeconds = Math.floor(safeDiff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const totalHours = safeDiff / 3600000;

  return {
    totalMs: safeDiff,
    totalHours,
    days,
    hours,
    minutes,
    seconds,
  };
}

export function getRankForHours(totalHours: number): RankProgress {
  const safeHours = Math.max(0, totalHours);
  let current = RANK_MILESTONES[0];
  let currentIndex = 0;

  for (let i = 0; i < RANK_MILESTONES.length; i++) {
    if (safeHours >= RANK_MILESTONES[i].minHours) {
      current = RANK_MILESTONES[i];
      currentIndex = i;
    } else {
      break;
    }
  }

  const next =
    currentIndex < RANK_MILESTONES.length - 1
      ? RANK_MILESTONES[currentIndex + 1]
      : null;

  if (!next) {
    return {
      current,
      next: null,
      progressPct: 100,
      hoursToNext: 0,
    };
  }

  const span = Math.max(1, next.minHours - current.minHours);
  const progressed = Math.max(0, safeHours - current.minHours);
  const progressPct = Math.min(100, Math.max(0, (progressed / span) * 100));
  const hoursToNext = Math.max(0, next.minHours - safeHours);

  return {
    current,
    next,
    progressPct,
    hoursToNext,
  };
}

export function getRankByTitle(rankTitle: string): RankMilestone {
  return (
    RANK_MILESTONES.find(
      (r) => r.title.toLowerCase() === rankTitle.trim().toLowerCase()
    ) ?? RANK_MILESTONES[0]
  );
}

export function isMilestoneUnlocked(
  milestone: RankMilestone,
  currentHours: number,
  bestStreakHours: number
): boolean {
  return Math.max(currentHours, bestStreakHours) >= milestone.minHours;
}

export function validateCustomStartDate(
  targetMs: number,
  nowMs: number
): { valid: boolean; error?: string } {
  if (!Number.isFinite(targetMs) || targetMs <= 0) {
    return { valid: false, error: 'Please enter a valid date and time.' };
  }
  if (targetMs > nowMs + 60_000) {
    return { valid: false, error: 'Start date cannot be in the future.' };
  }
  const tenYearsMs = 10 * 365 * 24 * 3600 * 1000;
  if (nowMs - targetMs > tenYearsMs) {
    return { valid: false, error: 'Start date must be within the last 10 years.' };
  }
  return { valid: true };
}

export function validateRelapseReason(
  reasonInput: string,
  quickTrigger?: string
): { valid: boolean; error?: string; cleanTrigger: string; cleanNote: string } {
  const trimmedReason = reasonInput.trim();
  const trimmedTrigger = (quickTrigger ?? '').trim();

  if (!trimmedReason && !trimmedTrigger) {
    return {
      valid: false,
      error: 'Reason is required so you stay accountable.',
      cleanTrigger: '',
      cleanNote: '',
    };
  }

  if (trimmedReason.length > MAX_NOTE_LENGTH) {
    return {
      valid: false,
      error: `Reason must be ${MAX_NOTE_LENGTH} characters or fewer.`,
      cleanTrigger: '',
      cleanNote: trimmedReason.slice(0, MAX_NOTE_LENGTH),
    };
  }

  const effectiveText = trimmedReason || trimmedTrigger;
  const cleanTrigger = (trimmedTrigger || effectiveText)
    .slice(0, MAX_TRIGGER_LENGTH)
    .trim();
  const cleanNote = effectiveText.slice(0, MAX_NOTE_LENGTH).trim();

  return {
    valid: true,
    cleanTrigger,
    cleanNote,
  };
}

export function generateRecordId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function recordRelapseTransition(
  state: TrackerState,
  trigger: string,
  note: string,
  nowMs: number
): {
  nextState: TrackerState;
  archivedStreak: StreakRecordItem;
  relapseLog: RelapseLogItem;
} {
  const elapsed = computeElapsedBreakdown(state.currentStreakStartMs, nowMs);
  const rank = getRankForHours(elapsed.totalHours);
  const updatedBest = Math.max(state.bestStreakHours, elapsed.totalHours);

  const archivedStreak: StreakRecordItem = {
    id: generateRecordId('streak'),
    startedAtMs: state.currentStreakStartMs,
    endedAtMs: nowMs,
    durationHours: Number(elapsed.totalHours.toFixed(2)),
    rankTitle: rank.current.title,
    trigger,
    createdAtMs: nowMs,
  };

  const relapseLog: RelapseLogItem = {
    id: generateRecordId('log'),
    trigger,
    note: note || trigger,
    streakDaysAtTime: Number((elapsed.totalHours / 24).toFixed(1)),
    createdAtMs: nowMs,
  };

  const nextState: TrackerState = {
    currentStreakStartMs: nowMs,
    bestStreakHours: Number(updatedBest.toFixed(2)),
    totalRelapses: state.totalRelapses + 1,
  };

  return { nextState, archivedStreak, relapseLog };
}

export function formatDurationCompact(totalHours: number): string {
  const safe = Math.max(0, totalHours);
  const days = Math.floor(safe / 24);
  const remHours = Math.floor(safe % 24);
  if (days === 0) {
    return `${remHours}h`;
  }
  return `${days}d ${remHours}h`;
}
