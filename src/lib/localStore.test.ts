import test from 'node:test';
import assert from 'node:assert/strict';
import { computeWorkoutStreakSummary } from './checkinEngine';
import { buildEmptyStore, stripLegacySeedData } from './localStore';

test('buildEmptyStore starts with zero fake streaks, logs, or check-ins', () => {
  const nowMs = new Date(2026, 5, 15, 12, 0, 0).getTime();
  const empty = buildEmptyStore(nowMs);
  assert.equal(empty.streaks.length, 0);
  assert.equal(empty.logs.length, 0);
  assert.equal(empty.checkIns.length, 0);
  assert.equal(empty.tracker.bestStreakHours, 0);
  assert.equal(empty.tracker.totalRelapses, 0);

  const summary = computeWorkoutStreakSummary(empty.checkIns, nowMs);
  assert.equal(summary.activeStreakDays, 0);
  assert.equal(summary.workoutStreakDays, 0);
  assert.equal(summary.totalXp, 0);
  assert.equal(summary.level, 1);
  assert.equal(summary.totalWorkoutSeconds, 0);
});

test('stripLegacySeedData removes old fake seed history while keeping genuine user check-ins', () => {
  const nowMs = new Date(2026, 5, 15, 12, 0, 0).getTime();
  const cleaned = stripLegacySeedData(
    {
      tracker: {
        currentStreakStartMs: nowMs - 25 * 86_400_000,
        bestStreakHours: 25 * 24,
        totalRelapses: 2,
      },
      streaks: [
        {
          id: 'seed_streak_1',
          startedAtMs: 0,
          endedAtMs: 1,
          durationHours: 100,
          rankTitle: 'Advanced',
          trigger: 'Nightfall',
          createdAtMs: 1,
        },
      ],
      logs: [
        {
          id: 'seed_log_1',
          trigger: 'Nightfall',
          note: 'Fake',
          streakDaysAtTime: 10,
          createdAtMs: 1,
        },
      ],
      checkIns: [
        {
          id: '2026-06-14',
          dateKey: '2026-06-14',
          urgeLevel: 2,
          mood: 'Locked In',
          workoutsDone: 4,
          workoutSeconds: 240,
          lessonDone: true,
          note: 'Stayed consistent with posture drills and phone docked early.',
          createdAtMs: 1,
          updatedAtMs: 1,
        },
        {
          id: '2026-06-15',
          dateKey: '2026-06-15',
          urgeLevel: 1,
          mood: 'Locked In',
          workoutsDone: 3,
          workoutSeconds: 180,
          lessonDone: true,
          note: 'Real morning pushups',
          createdAtMs: nowMs,
          updatedAtMs: nowMs,
        },
      ],
    },
    nowMs
  );

  assert.equal(cleaned.streaks.length, 0);
  assert.equal(cleaned.logs.length, 0);
  assert.equal(cleaned.tracker.bestStreakHours, 0);
  assert.equal(cleaned.checkIns.length, 1);
  assert.equal(cleaned.checkIns[0].note, 'Real morning pushups');
});
