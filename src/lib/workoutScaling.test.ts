import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWorkoutDifficultyTier,
  daysUntilNextDifficultyTier,
  scaleRepsLabel,
  scaleWorkoutsForStreak,
} from './workoutScaling';
import type { CoachWorkoutItem } from './coachEngine';

const SAMPLE_WORKOUTS: CoachWorkoutItem[] = [
  {
    id: 'w1',
    title: 'Cadence Pushups',
    focus: 'Home Workout',
    durationSeconds: 40,
    restSeconds: 15,
    repsLabel: '12 reps',
    cue: 'Keep elbows at 45 degrees.',
    completed: false,
  },
  {
    id: 'w2',
    title: 'Chin Tucks & Neck Hold',
    focus: 'Jawline & Face Yoga',
    durationSeconds: 30,
    restSeconds: 15,
    repsLabel: '30s hold',
    cue: 'Keep tongue on upper palate.',
    completed: false,
  },
];

test('computeWorkoutDifficultyTier advances cleanly across streak thresholds', () => {
  assert.equal(computeWorkoutDifficultyTier(0, 0).name, 'Foundation');
  assert.equal(computeWorkoutDifficultyTier(2, 1).name, 'Foundation');
  assert.equal(computeWorkoutDifficultyTier(3, 0).name, 'Momentum');
  assert.equal(computeWorkoutDifficultyTier(7, 2).name, 'Disciplined');
  assert.equal(computeWorkoutDifficultyTier(14, 10).name, 'Iron');
  assert.equal(computeWorkoutDifficultyTier(30, 0).name, 'Elite');
  // Uses workoutStreakDays if higher than activeStreakDays
  assert.equal(computeWorkoutDifficultyTier(2, 8).name, 'Disciplined');
});

test('daysUntilNextDifficultyTier reports remaining days and null at Elite', () => {
  const atDay0 = daysUntilNextDifficultyTier(0, 0);
  assert.equal(atDay0.tier.name, 'Foundation');
  assert.equal(atDay0.daysRemaining, 3);
  assert.equal(atDay0.nextTierName, 'Momentum');

  const atElite = daysUntilNextDifficultyTier(32, 0);
  assert.equal(atElite.tier.name, 'Elite');
  assert.equal(atElite.daysRemaining, null);
  assert.equal(atElite.nextTierName, null);
});

test('scaleRepsLabel updates counts, ranges, and second holds cleanly', () => {
  assert.equal(scaleRepsLabel('12 reps', 1.3, 50), '16 reps');
  assert.equal(scaleRepsLabel('8-10 reps', 1.5, 60), '12-15 reps');
  assert.equal(scaleRepsLabel('30s hold', 1.3, 40), '40s hold');
  assert.equal(scaleRepsLabel('12 reps', 1.0, 40), '12 reps');
});

test('scaleWorkoutsForStreak leaves Foundation unchanged and scales higher tiers within bounds', () => {
  const base = scaleWorkoutsForStreak(SAMPLE_WORKOUTS, 1, 0);
  assert.equal(base.tier.name, 'Foundation');
  assert.equal(base.workouts[0].durationSeconds, 40);
  assert.equal(base.workouts[0].restSeconds, 15);
  assert.equal(base.workouts[0].repsLabel, '12 reps');

  const iron = scaleWorkoutsForStreak(SAMPLE_WORKOUTS, 14, 14);
  assert.equal(iron.tier.name, 'Iron');
  assert.equal(iron.workouts[0].durationSeconds, 60); // 40 * 1.45 = 58 -> rounded 60
  assert.equal(iron.workouts[0].restSeconds, 10); // 15 - 5 = 10
  assert.equal(iron.workouts[0].repsLabel, '17 reps');
  assert.equal(iron.workouts[1].durationSeconds, 45); // 30 * 1.45 = 43.5 -> rounded 45
  assert.equal(iron.workouts[1].repsLabel, '45s hold');
});
