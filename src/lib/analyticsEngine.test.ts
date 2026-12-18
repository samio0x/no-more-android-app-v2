import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAnalyticsSeries,
  buildWeeklyUrgeMoodHeatmap,
  calculateEntryXp,
  computeAnalyticsOverview,
  getTimeSlotIdFromTimestamp,
  getWeekdayIndexFromDateKey,
} from './analyticsEngine';
import type { DailyCheckIn } from './checkinEngine';

test('calculateEntryXp matches checkinEngine daily XP formula', () => {
  const entry: DailyCheckIn = {
    id: '2026-06-15',
    dateKey: '2026-06-15',
    urgeLevel: 2,
    mood: 'Locked In',
    workoutsDone: 4, // 100
    workoutSeconds: 180, // 30
    lessonDone: true, // 50
    note: '',
    createdAtMs: 0,
    updatedAtMs: 0,
  };
  // 100 + 30 + 50 + 20 = 200
  assert.equal(calculateEntryXp(entry), 200);
});

test('buildAnalyticsSeries builds continuous day windows and preserves pre-window cumulative XP', () => {
  const nowMs = new Date(2026, 5, 15, 12, 0, 0).getTime(); // 2026-06-15
  const makeEntry = (
    dateKey: string,
    workoutsDone: number,
    urgeLevel: number,
    lessonDone: boolean = false
  ): DailyCheckIn => ({
    id: dateKey,
    dateKey,
    urgeLevel,
    mood: urgeLevel <= 2 ? 'Locked In' : 'Restless',
    workoutsDone,
    workoutSeconds: workoutsDone * 60,
    lessonDone,
    note: '',
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  });

  const checkIns: DailyCheckIn[] = [
    makeEntry('2026-06-15', 5, 1, true), // inside 7d
    makeEntry('2026-06-13', 3, 3, false), // inside 7d
    makeEntry('2026-06-01', 4, 4, false), // before 7d window -> contributes to baseline XP
  ];

  const series7 = buildAnalyticsSeries(checkIns, 7, nowMs);
  assert.equal(series7.length, 7);
  assert.equal(series7[0].dateKey, '2026-06-09');
  assert.equal(series7[6].dateKey, '2026-06-15');

  const preWindowXp = calculateEntryXp(checkIns[2]);
  assert.equal(series7[0].cumulativeXp, preWindowXp);
  assert.equal(series7[0].urgeLevel, null);
  assert.equal(series7[6].workoutsDone, 5);
  assert.equal(series7[6].urgeLevel, 1);

  const overview = computeAnalyticsOverview(checkIns, 7, nowMs);
  assert.equal(overview.workoutDays, 2);
  assert.equal(overview.consistencyPct, Math.round((2 / 7) * 100));
  assert.equal(overview.totalWindowWorkouts, 8);
  assert.equal(overview.avgUrge, 2);
  assert.equal(overview.urgeDelta, -2); // dropped from 3 to 1
  assert.equal(
    overview.totalXp,
    preWindowXp + calculateEntryXp(checkIns[1]) + calculateEntryXp(checkIns[0])
  );
});

test('getWeekdayIndexFromDateKey and getTimeSlotIdFromTimestamp map cleanly', () => {
  // 2026-06-15 is a Monday
  assert.equal(getWeekdayIndexFromDateKey('2026-06-15'), 0);
  // 2026-06-14 is a Sunday
  assert.equal(getWeekdayIndexFromDateKey('2026-06-14'), 6);
  // 2026-06-12 is a Friday
  assert.equal(getWeekdayIndexFromDateKey('2026-06-12'), 4);

  assert.equal(getTimeSlotIdFromTimestamp(new Date(2026, 5, 15, 7, 30).getTime()), 'morning');
  assert.equal(getTimeSlotIdFromTimestamp(new Date(2026, 5, 15, 14, 0).getTime()), 'afternoon');
  assert.equal(getTimeSlotIdFromTimestamp(new Date(2026, 5, 15, 19, 15).getTime()), 'evening');
  assert.equal(getTimeSlotIdFromTimestamp(new Date(2026, 5, 15, 22, 45).getTime()), 'night');
  assert.equal(getTimeSlotIdFromTimestamp(new Date(2026, 5, 15, 2, 0).getTime()), 'night');
});

test('buildWeeklyUrgeMoodHeatmap aggregates 4x7 matrix, filters range, and identifies peak risk day and slot', () => {
  const nowMs = new Date(2026, 5, 15, 12, 0, 0).getTime(); // Mon 2026-06-15

  const checkIns: DailyCheckIn[] = [
    {
      id: '2026-06-15', // Mon, morning
      dateKey: '2026-06-15',
      urgeLevel: 1,
      mood: 'Locked In',
      workoutsDone: 2,
      workoutSeconds: 120,
      lessonDone: true,
      note: '',
      createdAtMs: new Date(2026, 5, 15, 8, 0).getTime(),
      updatedAtMs: new Date(2026, 5, 15, 8, 0).getTime(),
    },
    {
      id: '2026-06-12', // Fri, night (high risk)
      dateKey: '2026-06-12',
      urgeLevel: 5,
      mood: 'Stressed',
      workoutsDone: 0,
      workoutSeconds: 0,
      lessonDone: false,
      note: '',
      createdAtMs: new Date(2026, 5, 12, 23, 0).getTime(),
      updatedAtMs: new Date(2026, 5, 12, 23, 0).getTime(),
    },
    {
      id: '2026-06-13', // Sat, evening
      dateKey: '2026-06-13',
      urgeLevel: 3,
      mood: 'Restless',
      workoutsDone: 1,
      workoutSeconds: 60,
      lessonDone: false,
      note: '',
      createdAtMs: new Date(2026, 5, 13, 18, 30).getTime(),
      updatedAtMs: new Date(2026, 5, 13, 18, 30).getTime(),
    },
    {
      id: '2026-06-01', // Outside 7d window -> excluded in 7D, included in 30D
      dateKey: '2026-06-01',
      urgeLevel: 4,
      mood: 'Stressed',
      workoutsDone: 0,
      workoutSeconds: 0,
      lessonDone: false,
      note: '',
      createdAtMs: new Date(2026, 5, 1, 22, 0).getTime(),
      updatedAtMs: new Date(2026, 5, 1, 22, 0).getTime(),
    },
  ];

  const hm7 = buildWeeklyUrgeMoodHeatmap(checkIns, 7, nowMs);
  assert.equal(hm7.rows.length, 4);
  assert.equal(hm7.cells.length, 28);
  assert.equal(hm7.insight.totalLoggedInWindow, 3);
  assert.equal(hm7.insight.highRiskCellCount, 1);
  assert.equal(hm7.insight.peakDay?.label, 'Fri');
  assert.equal(hm7.insight.peakDay?.avgUrge, 5);
  assert.equal(hm7.insight.peakSlot?.label, 'Night');
  assert.equal(hm7.insight.peakSlot?.avgUrge, 5);

  const friNight = hm7.cells.find((c) => c.id === '4_night');
  assert.ok(friNight);
  assert.equal(friNight.avgUrge, 5);
  assert.equal(friNight.dominantMood, 'Stressed');

  const hm30 = buildWeeklyUrgeMoodHeatmap(checkIns, 30, nowMs);
  assert.equal(hm30.insight.totalLoggedInWindow, 4);
  assert.equal(hm30.insight.highRiskCellCount, 2);
  assert.equal(hm30.insight.topMood?.mood, 'Stressed');
  assert.equal(hm30.insight.topMood?.count, 2);
});
