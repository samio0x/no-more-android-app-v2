import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeElapsedBreakdown,
  getRankByTitle,
  getRankForHours,
  isMilestoneUnlocked,
  recordRelapseTransition,
  validateCustomStartDate,
  validateRelapseReason,
  type TrackerState,
} from './streakEngine';
import { RANK_MILESTONES } from './ranks';

const BASE_NOW = 1_797_230_000_000;
const HOUR_MS = 3_600_000;

test('computeElapsedBreakdown calculates exact days, hours, minutes, seconds and clamps negatives', () => {
  const start = BASE_NOW - (25 * 24 + 7) * HOUR_MS - 43 * 60_000 - 2 * 1000;
  const res = computeElapsedBreakdown(start, BASE_NOW);
  assert.equal(res.days, 25);
  assert.equal(res.hours, 7);
  assert.equal(res.minutes, 43);
  assert.equal(res.seconds, 2);

  const clamped = computeElapsedBreakdown(BASE_NOW + 5000, BASE_NOW);
  assert.equal(clamped.days, 0);
  assert.equal(clamped.totalMs, 0);
});

test('getRankForHours progresses cleanly through Clown -> Noob -> Advanced -> Giga Chad', () => {
  const r0 = getRankForHours(0);
  assert.equal(r0.current.title, 'Clown');
  assert.equal(r0.next?.title, 'Noob');
  assert.equal(r0.progressPct, 0);

  const r1d = getRankForHours(24);
  assert.equal(r1d.current.title, 'Noob');
  assert.equal(r1d.next?.title, 'Novice');

  const r25d = getRankForHours(25 * 24);
  assert.equal(r25d.current.title, 'Advanced');
  assert.equal(r25d.next?.title, 'Sigma');

  const rMax = getRankForHours(130 * 24);
  assert.equal(rMax.current.title, 'Giga Chad');
  assert.equal(rMax.next, null);
  assert.equal(rMax.progressPct, 100);
});

test('isMilestoneUnlocked and getRankByTitle match the 9 No PMO ranks', () => {
  const advanced = RANK_MILESTONES.find((m) => m.id === 'advanced')!;
  assert.equal(isMilestoneUnlocked(advanced, 10, 100), false);
  assert.equal(isMilestoneUnlocked(advanced, 10, 360), true);
  assert.equal(getRankByTitle('Sigma').id, 'sigma');
});

test('validateCustomStartDate rejects future and >10y dates and accepts valid past dates', () => {
  assert.equal(validateCustomStartDate(BASE_NOW + 10 * 60_000, BASE_NOW).valid, false);
  assert.equal(
    validateCustomStartDate(BASE_NOW - 11 * 365 * 24 * HOUR_MS, BASE_NOW).valid,
    false
  );
  assert.equal(validateCustomStartDate(BASE_NOW - 5 * 24 * HOUR_MS, BASE_NOW).valid, true);
});

test('validateRelapseReason requires a non-empty reason and caps note at 500 chars', () => {
  assert.equal(validateRelapseReason('').valid, false);
  assert.equal(validateRelapseReason('x'.repeat(501)).valid, false);
  const ok = validateRelapseReason('  Nightfall  ');
  assert.equal(ok.valid, true);
  assert.equal(ok.cleanTrigger, 'Nightfall');
  assert.equal(ok.cleanNote, 'Nightfall');
});

test('recordRelapseTransition archives streak, updates bestStreakHours, logs reason, and resets timer', () => {
  const initial: TrackerState = {
    currentStreakStartMs: BASE_NOW - 18 * 24 * HOUR_MS,
    bestStreakHours: 48,
    totalRelapses: 1,
  };

  const { nextState, archivedStreak, relapseLog } = recordRelapseTransition(
    initial,
    'Nightfall',
    'Nightfall',
    BASE_NOW
  );

  assert.equal(nextState.currentStreakStartMs, BASE_NOW);
  assert.equal(nextState.bestStreakHours, 18 * 24);
  assert.equal(nextState.totalRelapses, 2);
  assert.equal(archivedStreak.durationHours, 18 * 24);
  assert.equal(archivedStreak.rankTitle, 'Advanced');
  assert.equal(relapseLog.trigger, 'Nightfall');
});
