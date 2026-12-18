import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWorkoutStreakSummary,
  formatDurationCompact,
  normalizeCheckInMood,
  recordWorkoutSessionCheckIn,
  shiftDateKey,
  toggleLessonCompletionCheckIn,
  toLocalDateKey,
  upsertDailyCheckIn,
  type DailyCheckIn,
} from './checkinEngine';
import {
  buildExerciseReminderContent,
  computeNextReminderDate,
  defaultReminderSettings,
  formatReminderTimeLabel,
  normalizeReminderTime,
  shouldTriggerReminder,
} from './reminders';

test('toLocalDateKey, shiftDateKey, and formatDurationCompact handle local dates and durations deterministically', () => {
  const sampleMs = new Date(2026, 5, 15, 14, 30, 0).getTime();
  const key = toLocalDateKey(sampleMs);
  assert.equal(key, '2026-06-15');
  assert.equal(shiftDateKey(key, -1), '2026-06-14');
  assert.equal(shiftDateKey(key, 1), '2026-06-16');

  assert.equal(formatDurationCompact(0), '0m');
  assert.equal(formatDurationCompact(45), '45s');
  assert.equal(formatDurationCompact(185), '3m 5s');
  assert.equal(formatDurationCompact(3720), '1h 2m');
});

test('computeWorkoutStreakSummary counts consecutive workout days, duration, lessons, and XP/level accurately', () => {
  const nowMs = new Date(2026, 5, 15, 12, 0, 0).getTime();
  const makeEntry = (
    dateKey: string,
    workoutsDone: number,
    urgeLevel: number,
    workoutSeconds: number = 120,
    lessonDone: boolean = false
  ): DailyCheckIn => ({
    id: dateKey,
    dateKey,
    urgeLevel,
    mood: 'Calm',
    workoutsDone,
    workoutSeconds,
    lessonDone,
    note: '',
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  });

  // Yesterday + 2 days ago done, today not yet done -> 2-day grace streak
  const twoDayGrace = computeWorkoutStreakSummary(
    [
      makeEntry('2026-06-14', 4, 2, 180, true),
      makeEntry('2026-06-13', 3, 3, 120, false),
      makeEntry('2026-06-11', 5, 1, 240, false), // skipped 2026-06-12
    ],
    nowMs
  );
  assert.equal(twoDayGrace.activeStreakDays, 2);
  assert.equal(twoDayGrace.workoutStreakDays, 2);
  assert.equal(twoDayGrace.workoutsToday, 0);
  assert.equal(twoDayGrace.totalWorkoutSeconds, 540);
  assert.equal(twoDayGrace.lessonsCompleted, 1);
  assert.equal(twoDayGrace.checkedInToday, false);
  assert.equal(twoDayGrace.recentAvgUrge, 2);
  // 12*25 (300) + 540/6 (90) + 50 + 3*20 (60) = 500 XP -> Level 3
  assert.equal(twoDayGrace.totalXp, 500);
  assert.equal(twoDayGrace.level, 3);

  // Add today's workout -> streak becomes 3
  const threeDays = computeWorkoutStreakSummary(
    [
      makeEntry('2026-06-15', 3, 1, 90, true),
      makeEntry('2026-06-14', 4, 2, 180, false),
      makeEntry('2026-06-13', 3, 3, 120, false),
    ],
    nowMs
  );
  assert.equal(threeDays.activeStreakDays, 3);
  assert.equal(threeDays.workoutStreakDays, 3);
  assert.equal(threeDays.workoutsToday, 3);
  assert.equal(threeDays.workoutSecondsToday, 90);
  assert.equal(threeDays.lessonDoneToday, true);
  assert.equal(threeDays.checkedInToday, true);
});

test('recordWorkoutSessionCheckIn, toggleLessonCompletionCheckIn, and upsertDailyCheckIn preserve each other without data loss', () => {
  const nowMs = new Date(2026, 5, 15, 18, 0, 0).getTime();
  const afterSession = recordWorkoutSessionCheckIn([], 4, 195, nowMs);
  assert.equal(afterSession.updatedEntry.workoutsDone, 4);
  assert.equal(afterSession.updatedEntry.workoutSeconds, 195);
  assert.equal(afterSession.updatedEntry.dateKey, '2026-06-15');

  const afterLesson = toggleLessonCompletionCheckIn(
    afterSession.nextCheckIns,
    true,
    nowMs + 5_000
  );
  assert.equal(afterLesson.updatedEntry.lessonDone, true);
  assert.equal(afterLesson.updatedEntry.workoutSeconds, 195);

  const invalidUrge = upsertDailyCheckIn(
    afterLesson.nextCheckIns,
    { urgeLevel: 9, mood: 'Calm', note: 'Bad urge input' },
    nowMs
  );
  assert.equal(invalidUrge.valid, false);

  const afterCheckIn = upsertDailyCheckIn(
    afterLesson.nextCheckIns,
    {
      urgeLevel: 2,
      mood: 'Restless',
      note: 'Completed posture drills after work.',
    },
    nowMs + 10_000
  );
  assert.equal(afterCheckIn.valid, true);
  assert.equal(afterCheckIn.updatedEntry?.urgeLevel, 2);
  assert.equal(afterCheckIn.updatedEntry?.mood, 'Restless');
  assert.equal(afterCheckIn.updatedEntry?.workoutsDone, 4);
  assert.equal(afterCheckIn.updatedEntry?.workoutSeconds, 195);
  assert.equal(afterCheckIn.updatedEntry?.lessonDone, true);
  assert.equal(normalizeCheckInMood('unknown'), 'Calm');
});

test('reminder time normalization, exercise trigger rules, and schedule date calculation work accurately', () => {
  assert.equal(normalizeReminderTime('7:5'), '21:30');
  assert.equal(normalizeReminderTime('09:45'), '09:45');
  assert.equal(formatReminderTimeLabel('21:30'), '9:30 PM');

  const settings = {
    ...defaultReminderSettings(),
    enabled: true,
    timeHHMM: '21:30',
  };
  const beforeTarget = new Date(2026, 5, 15, 21, 15, 0).getTime();
  const atTarget = new Date(2026, 5, 15, 21, 30, 0).getTime();

  assert.equal(
    shouldTriggerReminder(settings, beforeTarget, '2026-06-15', false),
    false
  );
  assert.equal(
    shouldTriggerReminder(settings, atTarget, '2026-06-15', false),
    true
  );
  assert.equal(
    shouldTriggerReminder(settings, atTarget, '2026-06-15', true),
    false
  );
  // Even if checked in today, unfinished exercises still trigger exercise reminder
  assert.equal(
    shouldTriggerReminder(settings, atTarget, '2026-06-15', true, {
      totalWorkouts: 5,
      completedWorkouts: 2,
    }),
    true
  );
  // When all exercises are done today, do not nag
  assert.equal(
    shouldTriggerReminder(settings, atTarget, '2026-06-15', false, {
      totalWorkouts: 5,
      completedWorkouts: 5,
    }),
    false
  );
  assert.equal(
    shouldTriggerReminder(
      { ...settings, lastFiredDateKey: '2026-06-15' },
      atTarget,
      '2026-06-15',
      false
    ),
    false
  );

  const msg = buildExerciseReminderContent({
    remainingWorkouts: 3,
    totalWorkouts: 6,
    nextExerciseTitle: 'Pushups',
    activeStreakDays: 4,
  });
  assert.match(msg.body, /3 exercises left today \(start with Pushups\)/);
  assert.match(msg.body, /4-day streak/);

  const sameDay = computeNextReminderDate('21:30', beforeTarget, false);
  assert.equal(sameDay.getDate(), 15);
  assert.equal(sameDay.getHours(), 21);

  const skippedToTomorrow = computeNextReminderDate('21:30', beforeTarget, true);
  assert.equal(skippedToTomorrow.getDate(), 16);

  const passedToTomorrow = computeNextReminderDate('21:30', atTarget, false);
  assert.equal(passedToTomorrow.getDate(), 16);
});
