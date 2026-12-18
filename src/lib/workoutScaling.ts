import type { CoachWorkoutItem } from './coachEngine';

export interface DifficultyTier {
  level: 1 | 2 | 3 | 4 | 5;
  name: 'Foundation' | 'Momentum' | 'Disciplined' | 'Iron' | 'Elite';
  minDays: number;
  nextTierDays: number | null;
  durationMultiplier: number;
  restDeltaSeconds: number;
  intensityLabel: string;
}

export const DIFFICULTY_TIERS: DifficultyTier[] = [
  {
    level: 1,
    name: 'Foundation',
    minDays: 0,
    nextTierDays: 3,
    durationMultiplier: 1.0,
    restDeltaSeconds: 0,
    intensityLabel: 'Base pace',
  },
  {
    level: 2,
    name: 'Momentum',
    minDays: 3,
    nextTierDays: 7,
    durationMultiplier: 1.15,
    restDeltaSeconds: -2,
    intensityLabel: '+15% volume',
  },
  {
    level: 3,
    name: 'Disciplined',
    minDays: 7,
    nextTierDays: 14,
    durationMultiplier: 1.3,
    restDeltaSeconds: -3,
    intensityLabel: '+30% volume',
  },
  {
    level: 4,
    name: 'Iron',
    minDays: 14,
    nextTierDays: 30,
    durationMultiplier: 1.45,
    restDeltaSeconds: -5,
    intensityLabel: '+45% volume',
  },
  {
    level: 5,
    name: 'Elite',
    minDays: 30,
    nextTierDays: null,
    durationMultiplier: 1.6,
    restDeltaSeconds: -5,
    intensityLabel: '+60% volume',
  },
];

/**
 * Computes workout difficulty tier from the highest of active streak days
 * or consecutive workout days so steady training unlocks harder sets.
 */
export function computeWorkoutDifficultyTier(
  activeStreakDays: number,
  workoutStreakDays: number = 0
): DifficultyTier {
  const effectiveDays = Math.max(
    0,
    Math.floor(Math.max(activeStreakDays, workoutStreakDays))
  );

  for (let i = DIFFICULTY_TIERS.length - 1; i >= 0; i--) {
    if (effectiveDays >= DIFFICULTY_TIERS[i].minDays) {
      return DIFFICULTY_TIERS[i];
    }
  }
  return DIFFICULTY_TIERS[0];
}

export function daysUntilNextDifficultyTier(
  activeStreakDays: number,
  workoutStreakDays: number = 0
): { tier: DifficultyTier; daysRemaining: number | null; nextTierName: string | null } {
  const effectiveDays = Math.max(
    0,
    Math.floor(Math.max(activeStreakDays, workoutStreakDays))
  );
  const tier = computeWorkoutDifficultyTier(effectiveDays, 0);
  if (tier.nextTierDays === null) {
    return { tier, daysRemaining: null, nextTierName: null };
  }
  const nextTier = DIFFICULTY_TIERS.find((t) => t.level === tier.level + 1) ?? null;
  return {
    tier,
    daysRemaining: Math.max(1, tier.nextTierDays - effectiveDays),
    nextTierName: nextTier?.name ?? null,
  };
}

function roundToNearest5(value: number): number {
  return Math.round(value / 5) * 5;
}

export function scaleRepsLabel(
  repsLabel: string,
  durationMultiplier: number,
  scaledDurationSeconds: number
): string {
  const trimmed = repsLabel.trim();
  if (durationMultiplier <= 1.01) return trimmed || `${scaledDurationSeconds}s`;

  // Pattern like "40s", "45s hold", "30 sec"
  const secMatch = /^(\d+)\s*(s|sec|secs|seconds)\b(.*)$/i.exec(trimmed);
  if (secMatch) {
    const suffix = secMatch[3] ?? '';
    return `${scaledDurationSeconds}s${suffix}`;
  }

  // Pattern like "12 reps", "10 pushups", "8-10 reps"
  const rangeMatch = /^(\d+)\s*[-–]\s*(\d+)\s*(.*)$/.exec(trimmed);
  if (rangeMatch) {
    const low = Math.max(1, Math.round(Number(rangeMatch[1]) * durationMultiplier));
    const high = Math.max(low + 1, Math.round(Number(rangeMatch[2]) * durationMultiplier));
    const unit = rangeMatch[3] ? ` ${rangeMatch[3].trim()}` : '';
    return `${low}-${high}${unit}`;
  }

  const countMatch = /^(\d+)\s+([a-zA-Z].*)$/.exec(trimmed);
  if (countMatch) {
    const count = Math.max(1, Math.round(Number(countMatch[1]) * durationMultiplier));
    return `${count} ${countMatch[2].trim()}`;
  }

  return trimmed || `${scaledDurationSeconds}s`;
}

export function scaleWorkoutForTier(
  workout: CoachWorkoutItem,
  tier: DifficultyTier
): CoachWorkoutItem {
  if (tier.level === 1) {
    return workout;
  }

  const scaledDuration = Math.min(
    120,
    Math.max(20, roundToNearest5(workout.durationSeconds * tier.durationMultiplier))
  );
  const scaledRest = Math.min(
    45,
    Math.max(10, workout.restSeconds + tier.restDeltaSeconds)
  );

  return {
    ...workout,
    durationSeconds: scaledDuration,
    restSeconds: scaledRest,
    repsLabel: scaleRepsLabel(
      workout.repsLabel,
      tier.durationMultiplier,
      scaledDuration
    ),
  };
}

export function scaleWorkoutsForStreak(
  workouts: CoachWorkoutItem[],
  activeStreakDays: number,
  workoutStreakDays: number = 0
): { tier: DifficultyTier; workouts: CoachWorkoutItem[] } {
  const tier = computeWorkoutDifficultyTier(activeStreakDays, workoutStreakDays);
  return {
    tier,
    workouts: workouts.map((w) => scaleWorkoutForTier(w, tier)),
  };
}
