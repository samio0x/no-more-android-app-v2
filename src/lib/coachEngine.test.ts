import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeChallengeDay,
  createInitialCoachState,
  emptyCoachUserInfo,
  formatCoachContextSummary,
  markWorkoutsCompleted,
  mergeKnownFacts,
  normalizeCoachResponse,
  normalizeTrainingArchetype,
  normalizeWorkoutFocus,
  toggleCoachLesson,
  toggleCoachMission,
  toggleCoachWorkout,
  validateCoachIntake,
  validatePhotoPayload,
} from './coachEngine';

test('createInitialCoachState starts without any pre-made routine or workouts until intake is completed', () => {
  const state = createInitialCoachState(1_700_000_000_000);
  assert.equal(state.profile.intakeComplete, false);
  assert.equal(state.missions.length, 0);
  assert.equal(state.workouts.length, 0);
  assert.equal(state.messages.length, 0);
});

test('validateCoachIntake requires physical fitness info and exercise focuses in addition to schedule/triggers', () => {
  const incomplete = emptyCoachUserInfo();
  incomplete.ageOrStage = '22, University student';
  const badResult = validateCoachIntake(incomplete);
  assert.equal(badResult.valid, false);
  assert.ok(badResult.missingFields.includes('bodyAndFitnessStats'));

  const complete = {
    ageOrStage: '22, University student',
    wakeSleepSchedule: 'Wake 7:00 AM, sleep 11:30 PM',
    dailySchedule: 'Classes 9am-3pm, free 7pm-11pm',
    biggestTriggers: 'Late night scrolling alone in bed',
    currentHabits: 'Phone charges by bed, zero equipment at home',
    bodyAndFitnessStats: '5ft 9in, 70kg, beginner pushups, forward neck posture',
    trainingStyle: 'Fighter' as const,
    workoutFocuses: ['Home Workout', 'Height & Posture', 'Jawline & Face Yoga'] as const,
    primaryGoal: 'Reach 90+ clean days and improve posture/jawline',
  };
  const okResult = validateCoachIntake({
    ...complete,
    workoutFocuses: [...complete.workoutFocuses],
  });
  assert.equal(okResult.valid, true);
  assert.equal(okResult.cleanInfo.trainingStyle, 'Fighter');
  assert.equal(okResult.missingFields.length, 0);
  assert.equal(normalizeTrainingArchetype('Soldier conditioning'), 'Soldier');
  assert.equal(normalizeTrainingArchetype('Gym aesthetics'), 'Gym');
});

test('normalizeCoachResponse refuses to populate routine missions or workouts when intakeComplete is false', () => {
  const init = createInitialCoachState(1_000);
  const blocked = normalizeCoachResponse(
    {
      reply: 'Tell me your info first.',
      missions: [{ title: 'Morning walk', category: 'Morning' }],
      workouts: [
        {
          title: 'Push-Ups',
          focus: 'Home Workout',
          durationSeconds: 40,
          restSeconds: 15,
          repsLabel: '3x12',
          cue: 'Keep core braced.',
        },
      ],
    },
    init.profile,
    init.missions,
    2_000,
    init.workouts
  );
  assert.equal(blocked.nextMissions.length, 0);
  assert.equal(blocked.nextWorkouts.length, 0);
});

test('normalizeWorkoutFocus maps categories cleanly and workout completion helpers work', () => {
  assert.equal(normalizeWorkoutFocus('Height & Posture'), 'Height & Posture');
  assert.equal(normalizeWorkoutFocus('Jawline Face Yoga'), 'Jawline & Face Yoga');
  assert.equal(normalizeWorkoutFocus('Upper Body Chest'), 'Home Workout');

  const init = createInitialCoachState(1_000);
  const completedProfile = {
    ...init.profile,
    intakeComplete: true,
    goal: 'Build discipline and fitness',
    userInfo: {
      ageOrStage: '24, Software engineer',
      wakeSleepSchedule: '6:30 AM - 10:30 PM',
      dailySchedule: 'Work 9-5, free evening',
      biggestTriggers: 'Stress after work at 8pm',
      currentHabits: 'Phone outside bedroom',
      bodyAndFitnessStats: '175cm, beginner, mild rounded shoulders',
      trainingStyle: 'Soldier' as const,
      workoutFocuses: ['Home Workout', 'Height & Posture', 'Jawline & Face Yoga'] as const,
      primaryGoal: 'Build discipline and fitness',
    },
  };

  const result = normalizeCoachResponse(
    {
      reply: 'Routine ready for your schedule.',
      lesson: {
        title: 'Control Your Breath Under Pressure',
        summary: 'Slow nasal exhalations drop cortisol fast when urges spike.',
        actionStep: 'Do 10 slow push-ups the second an evening trigger hits.',
        xpReward: 50,
      },
      missions: [{ title: 'Phone out of bedroom by 10pm', category: 'Night' }],
      workouts: [
        {
          title: 'Standard Push-Ups',
          focus: 'Home Workout',
          durationSeconds: 45,
          restSeconds: 15,
          repsLabel: '12 reps',
          cue: 'Lower chest slowly to floor.',
        },
        {
          title: 'Cobra Spine Stretch',
          focus: 'Height & Posture',
          durationSeconds: 30,
          restSeconds: 15,
          repsLabel: '30s hold',
          cue: 'Lift chest gently while keeping hips grounded.',
        },
        {
          title: 'Chin-Up Mewing Hold',
          focus: 'Jawline & Face Yoga',
          durationSeconds: 30,
          restSeconds: 10,
          repsLabel: '30s hold',
          cue: 'Press tongue flat on palate and tilt chin slightly up.',
        },
      ],
    },
    {
      ...completedProfile,
      userInfo: {
        ...completedProfile.userInfo,
        workoutFocuses: [...completedProfile.userInfo.workoutFocuses],
      },
    },
    [],
    2_000,
    []
  );

  assert.equal(result.nextWorkouts.length, 3);
  assert.equal(result.nextWorkouts[1].focus, 'Height & Posture');
  assert.equal(result.nextWorkouts[2].focus, 'Jawline & Face Yoga');
  assert.equal(result.nextLesson?.title, 'Control Your Breath Under Pressure');
  assert.equal(result.nextLesson?.archetype, 'Soldier');
  assert.equal(result.nextLesson?.completed, false);

  const toggledLesson = toggleCoachLesson(result.nextLesson);
  assert.equal(toggledLesson?.completed, true);

  const toggled = toggleCoachWorkout(result.nextWorkouts, result.nextWorkouts[0].id);
  assert.equal(toggled[0].completed, true);

  const batchDone = markWorkoutsCompleted(
    result.nextWorkouts,
    result.nextWorkouts.map((w) => w.id)
  );
  assert.equal(batchDone.every((w) => w.completed), true);
});

test('validatePhotoPayload, mergeKnownFacts, toggleCoachMission, and formatCoachContextSummary work properly', () => {
  assert.equal(validatePhotoPayload('image/jpeg', 'abcd1234').ok, true);
  assert.equal(validatePhotoPayload('image/gif', 'abcd1234').ok, false);

  const merged = mergeKnownFacts(['A', 'B'], ['a', 'C'], 2);
  assert.deepEqual(merged, ['B', 'C']);

  const day = computeChallengeDay(1_000, 1_000 + 5 * 86_400_000);
  assert.equal(day, 6);

  const m = toggleCoachMission([{ id: 'm1', title: 'Walk', category: 'Daily', completed: false }], 'm1');
  assert.equal(m[0].completed, true);

  const init = createInitialCoachState(1_000);
  init.profile.intakeComplete = true;
  init.profile.userInfo = {
    ageOrStage: '23, Freelancer',
    wakeSleepSchedule: '7am - 11pm',
    dailySchedule: 'Home office all day',
    biggestTriggers: 'Afternoon boredom around 3pm',
    currentHabits: 'Walks daily',
    bodyAndFitnessStats: '178cm, 72kg, intermediate calisthenics',
    trainingStyle: 'Calisthenics',
    workoutFocuses: ['Home Workout', 'Jawline & Face Yoga'],
    primaryGoal: 'Hit 60 days clean',
  };
  init.profile.goal = 'Hit 60 days clean';

  const summary = formatCoachContextSummary(
    init.profile,
    init.missions,
    {
      currentDays: 25,
      rankTitle: 'Advanced',
      bestStreakHours: 25 * 24,
      totalRelapses: 2,
      recentTrigger: 'Nightfall',
    },
    1_000 + 5 * 86_400_000
  );

  assert.match(summary, /178cm, 72kg/);
  assert.match(summary, /Calisthenics/);
  assert.match(summary, /Jawline & Face Yoga/);
  assert.match(summary, /25 days/);

  const normalizedWithSources = normalizeCoachResponse(
    {
      reply: 'Try wall angels and push-ups daily.',
      sources: [
        { title: 'Healthline Posture Guide', uri: 'https://www.healthline.com/health/posture' },
        { title: 'Bad URI', uri: 'javascript:alert(1)' },
      ],
    },
    init.profile,
    init.missions,
    5_000,
    init.workouts
  );
  assert.equal(normalizedWithSources.message.sources?.length, 1);
  assert.equal(
    normalizedWithSources.message.sources?.[0].uri,
    'https://www.healthline.com/health/posture'
  );
});

test('resetDailyChecksIfNewDay clears completed flags when dateKey changes', async () => {
  const { resetDailyChecksIfNewDay } = await import('./coachEngine');
  const init = createInitialCoachState(1_000);
  const doneState = {
    ...init,
    profile: { ...init.profile, intakeComplete: true },
    lastRoutineDateKey: '2026-12-14',
    missions: [{ id: 'm1', title: 'Dock phone', category: 'Night', completed: true }],
    workouts: [
      {
        id: 'w1',
        title: 'Push-Ups',
        focus: 'Home Workout' as const,
        durationSeconds: 40,
        restSeconds: 15,
        repsLabel: '12 reps',
        cue: 'Brace core.',
        completed: true,
      },
    ],
    lesson: {
      id: 'l1',
      title: 'Own the First Hour',
      summary: 'Start moving before checking feeds.',
      actionStep: 'Drink water and complete 20 squats.',
      archetype: 'Fighter' as const,
      xpReward: 50,
      completed: true,
    },
  };

  const sameDay = resetDailyChecksIfNewDay(doneState, '2026-12-14');
  assert.equal(sameDay.workouts[0].completed, true);
  assert.equal(sameDay.lesson?.completed, true);

  const nextDay = resetDailyChecksIfNewDay(doneState, '2026-12-15');
  assert.equal(nextDay.lastRoutineDateKey, '2026-12-15');
  assert.equal(nextDay.workouts[0].completed, false);
  assert.equal(nextDay.missions[0].completed, false);
  assert.equal(nextDay.lesson?.completed, false);
});

test('step-by-step intake validation and requestedPhoto normalization work cleanly', async () => {
  const { INTAKE_STEPS, validateIntakeStep } = await import('./coachEngine');
  assert.equal(INTAKE_STEPS.length, 10);
  assert.equal(INTAKE_STEPS.some((s) => s.id === 'bodyPhoto'), true);
  assert.equal(INTAKE_STEPS.some((s) => s.id === 'jawlinePhoto'), true);
  assert.equal(INTAKE_STEPS.some((s) => s.id === 'extraPhoto'), true);

  const info = emptyCoachUserInfo();
  assert.equal(validateIntakeStep('ageOrStage', info).valid, false);
  info.ageOrStage = '22, Student';
  assert.equal(validateIntakeStep('ageOrStage', info).valid, true);
  assert.equal(validateIntakeStep('bodyPhoto', info).valid, true);

  const init = createInitialCoachState(1_000);
  init.profile.intakeComplete = true;
  const resp = normalizeCoachResponse(
    {
      reply: 'Upload a side-profile jawline photo so I can check your neck angle.',
      requestedPhoto: {
        needed: true,
        photoType: 'jawline',
        prompt: 'Upload side-profile jawline photo',
      },
    },
    init.profile,
    [],
    2_000,
    []
  );
  assert.equal(resp.message.requestedPhoto?.needed, true);
  assert.equal(resp.message.requestedPhoto?.photoType, 'jawline');
});

