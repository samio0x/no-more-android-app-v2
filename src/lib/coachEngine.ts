export type WorkoutFocus =
  | 'Home Workout'
  | 'Height & Posture'
  | 'Jawline & Face Yoga';

export const WORKOUT_FOCUS_OPTIONS: WorkoutFocus[] = [
  'Home Workout',
  'Height & Posture',
  'Jawline & Face Yoga',
];

export type TrainingArchetype = 'Fighter' | 'Gym' | 'Calisthenics' | 'Soldier';

export const TRAINING_ARCHETYPE_OPTIONS: Array<{
  id: TrainingArchetype;
  tagline: string;
}> = [
  { id: 'Fighter', tagline: 'Boxing footwork, explosiveness & grit' },
  { id: 'Gym', tagline: 'Strength, aesthetics & progressive overload' },
  { id: 'Calisthenics', tagline: 'Bodyweight mastery, core & control' },
  { id: 'Soldier', tagline: 'Tactical endurance, cadence & discipline' },
];

export interface CoachQuestion {
  prompt: string;
  options: string[];
}

export interface CoachMission {
  id: string;
  title: string;
  category: string;
  completed: boolean;
}

export interface CoachWorkoutItem {
  id: string;
  title: string;
  focus: WorkoutFocus;
  durationSeconds: number;
  restSeconds: number;
  repsLabel: string;
  cue: string;
  completed: boolean;
}

export interface CoachLesson {
  id: string;
  title: string;
  summary: string;
  actionStep: string;
  archetype: TrainingArchetype;
  xpReward: number;
  completed: boolean;
}

export interface CoachUserInfo {
  ageOrStage: string;
  wakeSleepSchedule: string;
  dailySchedule: string;
  biggestTriggers: string;
  currentHabits: string;
  bodyAndFitnessStats: string;
  trainingStyle: TrainingArchetype;
  workoutFocuses: WorkoutFocus[];
  primaryGoal: string;
}

export interface CoachProfile {
  intakeComplete: boolean;
  userInfo: CoachUserInfo;
  goal: string;
  knownFacts: string[];
  photoInsights: string[];
  startedAtMs: number;
}

export interface CoachSource {
  title: string;
  uri: string;
}

export type PhotoRequestType = 'body' | 'jawline' | 'posture' | 'form' | 'other';

export interface CoachPhotoRequest {
  needed: boolean;
  photoType: PhotoRequestType;
  prompt: string;
}

export type IntakeStepId =
  | 'trainingStyle'
  | 'workoutFocuses'
  | 'ageOrStage'
  | 'bodyStats'
  | 'schedule'
  | 'habitsTriggers'
  | 'primaryGoal'
  | 'bodyPhoto'
  | 'jawlinePhoto'
  | 'extraPhoto';

export const INTAKE_STEPS: Array<{
  id: IntakeStepId;
  title: string;
  subtitle: string;
  isPhotoStep?: boolean;
  optional?: boolean;
}> = [
  {
    id: 'trainingStyle',
    title: 'How do you want to train?',
    subtitle: 'Pick your training style so the AI shapes every workout and daily lesson.',
  },
  {
    id: 'workoutFocuses',
    title: 'What should your routine focus on?',
    subtitle: 'Select one or more focus areas for your daily guided exercises.',
  },
  {
    id: 'ageOrStage',
    title: 'What is your age and daily routine?',
    subtitle: 'Helps match training volume and recovery to your stage of life.',
  },
  {
    id: 'bodyStats',
    title: 'What are your body stats & fitness level?',
    subtitle: 'Share your height, weight, and current exercise ability.',
  },
  {
    id: 'schedule',
    title: 'When do you wake, sleep & train?',
    subtitle: 'Tell the AI your sleep hours and when you are free each day.',
  },
  {
    id: 'habitsTriggers',
    title: 'What habits or triggers hold you back?',
    subtitle: 'Be honest about late-night phone habits, stress, or skipped sessions.',
  },
  {
    id: 'primaryGoal',
    title: 'What is your #1 goal right now?',
    subtitle: 'Pick what you want to achieve over the next 30 to 90 days.',
  },
  {
    id: 'bodyPhoto',
    title: 'Share a Body & Posture Photo',
    subtitle:
      'Take or upload a front or side upper-body photo so the AI can assess posture, symmetry, and starting physique.',
    isPhotoStep: true,
    optional: true,
  },
  {
    id: 'jawlinePhoto',
    title: 'Share a Jawline / Profile Photo',
    subtitle:
      'Upload a clear jawline or side-profile photo so the AI can customize face-yoga, neck posture, and jawline exercises.',
    isPhotoStep: true,
    optional: true,
  },
  {
    id: 'extraPhoto',
    title: 'Any Other Photo (If Necessary)?',
    subtitle:
      'Optional: upload a side-posture check, back alignment, or home equipment photo if there is anything else the AI should see.',
    isPhotoStep: true,
    optional: true,
  },
];

export interface CoachMessage {
  id: string;
  role: 'coach' | 'user';
  text: string;
  photoDataUrl?: string;
  question?: CoachQuestion;
  requestedPhoto?: CoachPhotoRequest;
  sources?: CoachSource[];
  createdAtMs: number;
}

export interface CoachState {
  profile: CoachProfile;
  missions: CoachMission[];
  workouts: CoachWorkoutItem[];
  lesson?: CoachLesson;
  messages: CoachMessage[];
  lastRoutineDateKey?: string;
}

export interface CoachStreakContext {
  currentDays: number;
  rankTitle: string;
  bestStreakHours: number;
  totalRelapses: number;
  recentTrigger?: string;
  recentRelapses?: Array<{
    trigger: string;
    note: string;
    streakDaysAtTime: number;
  }>;
  pastStreaks?: Array<{
    rankTitle: string;
    days: number;
    trigger: string;
  }>;
  workoutStreakDays?: number;
  todayWorkoutsDone?: number;
  todayWorkoutSeconds?: number;
  totalWorkoutSeconds?: number;
  totalXp?: number;
  level?: number;
  lessonCompletedToday?: boolean;
  recentAvgUrge?: number | null;
  recentCheckIns?: Array<{
    dateKey: string;
    mood: string;
    urgeLevel: number;
    workoutsDone: number;
    workoutSeconds?: number;
    note: string;
  }>;
  difficultyTierName?: string;
  difficultyIntensityLabel?: string;
  progressPhotosSummary?: string;
}

export interface RawCoachModelPayload {
  reply?: unknown;
  nextQuestion?: {
    prompt?: unknown;
    options?: unknown;
  } | null;
  goalUpdate?: unknown;
  newFacts?: unknown;
  photoObservation?: unknown;
  missions?: unknown;
  workouts?: unknown;
  lesson?: {
    title?: unknown;
    summary?: unknown;
    actionStep?: unknown;
    xpReward?: unknown;
  } | null;
  requestedPhoto?: {
    needed?: unknown;
    photoType?: unknown;
    prompt?: unknown;
  } | null;
  sources?: unknown;
}

const DAY_MS = 86_400_000;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BASE64_CHARS = 6_000_000;

export function emptyCoachUserInfo(): CoachUserInfo {
  return {
    ageOrStage: '',
    wakeSleepSchedule: '',
    dailySchedule: '',
    biggestTriggers: '',
    currentHabits: '',
    bodyAndFitnessStats: '',
    trainingStyle: 'Calisthenics',
    workoutFocuses: ['Home Workout', 'Height & Posture', 'Jawline & Face Yoga'],
    primaryGoal: '',
  };
}

export function normalizeTrainingArchetype(input: unknown): TrainingArchetype {
  const raw = String(input ?? '').toLowerCase();
  if (raw.includes('fight') || raw.includes('box') || raw.includes('mma')) {
    return 'Fighter';
  }
  if (raw.includes('gym') || raw.includes('lift') || raw.includes('aesthet')) {
    return 'Gym';
  }
  if (raw.includes('soldier') || raw.includes('milit') || raw.includes('tactic')) {
    return 'Soldier';
  }
  return 'Calisthenics';
}

export function normalizeWorkoutFocus(input: unknown): WorkoutFocus {
  const raw = String(input ?? '').toLowerCase();
  if (raw.includes('height') || raw.includes('posture') || raw.includes('stretch')) {
    return 'Height & Posture';
  }
  if (raw.includes('jaw') || raw.includes('face') || raw.includes('mew')) {
    return 'Jawline & Face Yoga';
  }
  return 'Home Workout';
}

export function validateCoachIntake(info: CoachUserInfo): {
  valid: boolean;
  error?: string;
  missingFields: string[];
  cleanInfo: CoachUserInfo;
} {
  const validFocuses = Array.isArray(info.workoutFocuses)
    ? info.workoutFocuses.filter((f): f is WorkoutFocus =>
        WORKOUT_FOCUS_OPTIONS.includes(f)
      )
    : [];

  const cleanInfo: CoachUserInfo = {
    ageOrStage: String(info.ageOrStage ?? '').trim().slice(0, 140),
    wakeSleepSchedule: String(info.wakeSleepSchedule ?? '').trim().slice(0, 140),
    dailySchedule: String(info.dailySchedule ?? '').trim().slice(0, 220),
    biggestTriggers: String(info.biggestTriggers ?? '').trim().slice(0, 220),
    currentHabits: String(info.currentHabits ?? '').trim().slice(0, 220),
    bodyAndFitnessStats: String(info.bodyAndFitnessStats ?? '').trim().slice(0, 220),
    trainingStyle: normalizeTrainingArchetype(info.trainingStyle),
    workoutFocuses: Array.from(new Set(validFocuses)),
    primaryGoal: String(info.primaryGoal ?? '').trim().slice(0, 160),
  };

  const textChecks: Array<
    [keyof Omit<CoachUserInfo, 'workoutFocuses' | 'trainingStyle'>, string]
  > = [
    ['ageOrStage', 'age or occupation'],
    ['wakeSleepSchedule', 'wake and sleep times'],
    ['dailySchedule', 'daily routine and free time'],
    ['biggestTriggers', 'main triggers and danger hours'],
    ['currentHabits', 'daily habits and phone setup'],
    ['bodyAndFitnessStats', 'body stats and fitness level'],
    ['primaryGoal', 'main goal'],
  ];

  const missingFields: string[] = [];
  const missingLabels: string[] = [];

  for (const [key, label] of textChecks) {
    if (cleanInfo[key].length < 2) {
      missingFields.push(key);
      missingLabels.push(label);
    }
  }

  if (cleanInfo.workoutFocuses.length === 0) {
    missingFields.push('workoutFocuses');
    missingLabels.push('at least one exercise focus');
  }

  if (missingFields.length > 0) {
    return {
      valid: false,
      error: `Please fill in your ${missingLabels.join(', ')} before generating a routine.`,
      missingFields,
      cleanInfo,
    };
  }

  return {
    valid: true,
    missingFields: [],
    cleanInfo,
  };
}

export function validateIntakeStep(
  stepId: IntakeStepId,
  info: CoachUserInfo
): { valid: boolean; error?: string } {
  switch (stepId) {
    case 'trainingStyle':
      return { valid: true };
    case 'workoutFocuses':
      return info.workoutFocuses.length > 0
        ? { valid: true }
        : { valid: false, error: 'Select at least one focus area.' };
    case 'ageOrStage':
      return info.ageOrStage.trim().length >= 2
        ? { valid: true }
        : { valid: false, error: 'Enter your age or occupation to continue.' };
    case 'bodyStats':
      return info.bodyAndFitnessStats.trim().length >= 2
        ? { valid: true }
        : { valid: false, error: 'Share your height, weight, or fitness level.' };
    case 'schedule':
      return info.wakeSleepSchedule.trim().length >= 2 &&
        info.dailySchedule.trim().length >= 2
        ? { valid: true }
        : {
            valid: false,
            error: 'Enter both your wake/sleep times and free training window.',
          };
    case 'habitsTriggers':
      return info.biggestTriggers.trim().length >= 2 &&
        info.currentHabits.trim().length >= 2
        ? { valid: true }
        : {
            valid: false,
            error: 'Share your main triggers and daily habits to continue.',
          };
    case 'primaryGoal':
      return info.primaryGoal.trim().length >= 2
        ? { valid: true }
        : { valid: false, error: 'Enter your main goal to continue.' };
    case 'bodyPhoto':
    case 'jawlinePhoto':
    case 'extraPhoto':
      return { valid: true };
  }
}

export function normalizePhotoRequestType(input: unknown): PhotoRequestType {
  const raw = String(input ?? '').toLowerCase();
  if (raw.includes('jaw') || raw.includes('face') || raw.includes('profile')) {
    return 'jawline';
  }
  if (raw.includes('posture') || raw.includes('spine') || raw.includes('back')) {
    return 'posture';
  }
  if (raw.includes('form') || raw.includes('exercise')) {
    return 'form';
  }
  if (raw.includes('body') || raw.includes('physique') || raw.includes('chest')) {
    return 'body';
  }
  return 'other';
}

export function computeChallengeDay(
  startedAtMs: number,
  nowMs: number = Date.now()
): number {
  const diff = Math.max(0, nowMs - startedAtMs);
  const day = Math.floor(diff / DAY_MS) + 1;
  return Math.min(120, Math.max(1, day));
}

export function createInitialCoachState(nowMs: number = Date.now()): CoachState {
  const dt = new Date(nowMs);
  const todayKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  return {
    profile: {
      intakeComplete: false,
      userInfo: emptyCoachUserInfo(),
      goal: '',
      knownFacts: [],
      photoInsights: [],
      startedAtMs: nowMs,
    },
    missions: [],
    workouts: [],
    messages: [],
    lastRoutineDateKey: todayKey,
  };
}

export function resetDailyChecksIfNewDay(
  state: CoachState,
  todayKey: string
): CoachState {
  if (!state.profile.intakeComplete || !todayKey) return state;
  if (state.lastRoutineDateKey === todayKey) return state;

  return {
    ...state,
    lastRoutineDateKey: todayKey,
    missions: state.missions.map((m) => ({ ...m, completed: false })),
    workouts: state.workouts.map((w) => ({ ...w, completed: false })),
    lesson: state.lesson
      ? { ...state.lesson, completed: false }
      : undefined,
  };
}

export function validatePhotoPayload(
  mimeType: string,
  base64Data: string
): { ok: true } | { ok: false; error: string } {
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return {
      ok: false,
      error: 'Please upload a JPEG, PNG, or WebP image.',
    };
  }
  if (!base64Data || base64Data.length > MAX_BASE64_CHARS) {
    return {
      ok: false,
      error: 'Photo is too large. Please choose a smaller image.',
    };
  }
  return { ok: true };
}

function cleanStringList(input: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of input) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, maxLen);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function mergeKnownFacts(
  existingFacts: string[],
  incomingFacts: string[],
  maxFacts: number = 12
): string[] {
  const merged: string[] = [];
  const seen = new Set<string>();

  for (const raw of [...existingFacts, ...incomingFacts]) {
    const trimmed = raw.trim().slice(0, 120);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(trimmed);
  }

  if (merged.length <= maxFacts) return merged;
  return merged.slice(merged.length - maxFacts);
}

export function normalizeCoachResponse(
  raw: RawCoachModelPayload,
  existingProfile: CoachProfile,
  existingMissions: CoachMission[],
  nowMs: number = Date.now(),
  existingWorkouts: CoachWorkoutItem[] = [],
  existingLesson?: CoachLesson
): {
  message: CoachMessage;
  nextProfile: CoachProfile;
  nextMissions: CoachMission[];
  nextWorkouts: CoachWorkoutItem[];
  nextLesson?: CoachLesson;
} {
  const replyText =
    typeof raw.reply === 'string' && raw.reply.trim().length > 0
      ? raw.reply.trim()
      : 'Stay locked in today. Step away from screens if boredom hits and stick to your daily routine.';

  const rawPrompt =
    raw.nextQuestion && typeof raw.nextQuestion.prompt === 'string'
      ? raw.nextQuestion.prompt.trim().slice(0, 180)
      : '';
  const rawOptions = raw.nextQuestion
    ? cleanStringList(raw.nextQuestion.options, 4, 60)
    : [];

  const question: CoachQuestion | undefined = rawPrompt
    ? {
        prompt: rawPrompt,
        options:
          rawOptions.length >= 2
            ? rawOptions
            : ['Feeling focused', 'Fighting a mild urge', 'Adjust my routine'],
      }
    : undefined;

  const incomingFacts = cleanStringList(raw.newFacts, 4, 120);
  const photoObs =
    typeof raw.photoObservation === 'string'
      ? raw.photoObservation.trim().slice(0, 160)
      : '';

  const goalUpdate =
    typeof raw.goalUpdate === 'string' && raw.goalUpdate.trim().length > 2
      ? raw.goalUpdate.trim().slice(0, 120)
      : existingProfile.goal;

  const nextProfile: CoachProfile = {
    ...existingProfile,
    goal: goalUpdate,
    knownFacts: mergeKnownFacts(existingProfile.knownFacts, incomingFacts, 12),
    photoInsights: photoObs
      ? mergeKnownFacts(existingProfile.photoInsights, [photoObs], 6)
      : existingProfile.photoInsights,
  };

  // Never allow routine missions or workouts until full user info intake is completed.
  let nextMissions: CoachMission[] = existingProfile.intakeComplete
    ? existingMissions
    : [];
  let nextWorkouts: CoachWorkoutItem[] = existingProfile.intakeComplete
    ? existingWorkouts
    : [];

  if (
    existingProfile.intakeComplete &&
    Array.isArray(raw.missions) &&
    raw.missions.length > 0
  ) {
    const existingByTitle = new Map(
      existingMissions.map((m) => [m.title.toLowerCase(), m.completed])
    );
    const parsedMissions: CoachMission[] = [];
    const seenTitles = new Set<string>();

    for (let i = 0; i < raw.missions.length && parsedMissions.length < 4; i++) {
      const item = raw.missions[i] as { title?: unknown; category?: unknown } | null;
      if (!item || typeof item.title !== 'string') continue;
      const title = item.title.trim().slice(0, 110);
      if (!title) continue;
      const key = title.toLowerCase();
      if (seenTitles.has(key)) continue;
      seenTitles.add(key);

      const category =
        typeof item.category === 'string' && item.category.trim()
          ? item.category.trim().slice(0, 24)
          : 'Routine';

      parsedMissions.push({
        id: `mission_${nowMs}_${i}`,
        title,
        category,
        completed: existingByTitle.get(key) ?? false,
      });
    }

    if (parsedMissions.length > 0) {
      nextMissions = parsedMissions;
    }
  }

  if (
    existingProfile.intakeComplete &&
    Array.isArray(raw.workouts) &&
    raw.workouts.length > 0
  ) {
    const existingWorkoutByTitle = new Map(
      existingWorkouts.map((w) => [w.title.toLowerCase(), w.completed])
    );
    const parsedWorkouts: CoachWorkoutItem[] = [];
    const seenTitles = new Set<string>();

    for (let i = 0; i < raw.workouts.length && parsedWorkouts.length < 6; i++) {
      const item = raw.workouts[i] as {
        title?: unknown;
        focus?: unknown;
        durationSeconds?: unknown;
        restSeconds?: unknown;
        repsLabel?: unknown;
        cue?: unknown;
      } | null;
      if (!item || typeof item.title !== 'string') continue;
      const title = item.title.trim().slice(0, 80);
      if (!title) continue;
      const key = title.toLowerCase();
      if (seenTitles.has(key)) continue;
      seenTitles.add(key);

      const durationNum = Number(item.durationSeconds);
      const restNum = Number(item.restSeconds);

      parsedWorkouts.push({
        id: `workout_${nowMs}_${i}`,
        title,
        focus: normalizeWorkoutFocus(item.focus),
        durationSeconds: Number.isFinite(durationNum)
          ? Math.min(180, Math.max(15, Math.round(durationNum)))
          : 40,
        restSeconds: Number.isFinite(restNum)
          ? Math.min(60, Math.max(10, Math.round(restNum)))
          : 15,
        repsLabel:
          typeof item.repsLabel === 'string' && item.repsLabel.trim()
            ? item.repsLabel.trim().slice(0, 32)
            : '40s',
        cue:
          typeof item.cue === 'string' && item.cue.trim()
            ? item.cue.trim().slice(0, 160)
            : 'Move with controlled form and steady nasal breathing.',
        completed: existingWorkoutByTitle.get(key) ?? false,
      });
    }

    if (parsedWorkouts.length > 0) {
      nextWorkouts = parsedWorkouts;
    }
  }

  const parsedSources: CoachSource[] = [];
  if (Array.isArray(raw.sources)) {
    const seenUris = new Set<string>();
    for (const item of raw.sources) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as { title?: unknown; uri?: unknown };
      const uri = typeof rec.uri === 'string' ? rec.uri.trim() : '';
      if (!/^https?:\/\//i.test(uri) || seenUris.has(uri)) continue;
      seenUris.add(uri);
      const title =
        typeof rec.title === 'string' && rec.title.trim()
          ? rec.title.trim().slice(0, 80)
          : new URL(uri).hostname;
      parsedSources.push({ title, uri });
      if (parsedSources.length >= 4) break;
    }
  }

  let nextLesson: CoachLesson | undefined = existingProfile.intakeComplete
    ? existingLesson
    : undefined;

  if (
    existingProfile.intakeComplete &&
    raw.lesson &&
    typeof raw.lesson.title === 'string' &&
    raw.lesson.title.trim().length > 0
  ) {
    const title = raw.lesson.title.trim().slice(0, 90);
    const sameTitle =
      existingLesson?.title.toLowerCase() === title.toLowerCase();
    const rawXp = Number(raw.lesson.xpReward);
    const xpReward = Number.isFinite(rawXp)
      ? Math.min(100, Math.max(25, Math.round(rawXp)))
      : 50;

    nextLesson = {
      id: `lesson_${nowMs}`,
      title,
      summary:
        typeof raw.lesson.summary === 'string' && raw.lesson.summary.trim()
          ? raw.lesson.summary.trim().slice(0, 220)
          : 'Consistency under pressure builds real confidence. Execute your training block before distraction hits.',
      actionStep:
        typeof raw.lesson.actionStep === 'string' &&
        raw.lesson.actionStep.trim()
          ? raw.lesson.actionStep.trim().slice(0, 140)
          : 'Complete your guided exercises and log your check-in before bed.',
      archetype: existingProfile.userInfo.trainingStyle,
      xpReward,
      completed: sameTitle ? Boolean(existingLesson?.completed) : false,
    };
  }

  const rawPhotoReq = raw.requestedPhoto;
  const requestedPhoto: CoachPhotoRequest | undefined =
    rawPhotoReq &&
    Boolean(rawPhotoReq.needed) &&
    typeof rawPhotoReq.prompt === 'string' &&
    rawPhotoReq.prompt.trim().length > 0
      ? {
          needed: true,
          photoType: normalizePhotoRequestType(rawPhotoReq.photoType),
          prompt: rawPhotoReq.prompt.trim().slice(0, 140),
        }
      : undefined;

  return {
    message: {
      id: `coach_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
      role: 'coach',
      text: replyText,
      question,
      requestedPhoto,
      sources: parsedSources.length > 0 ? parsedSources : undefined,
      createdAtMs: nowMs,
    },
    nextProfile,
    nextMissions,
    nextWorkouts,
    nextLesson,
  };
}

export function toggleCoachMission(
  missions: CoachMission[],
  missionId: string
): CoachMission[] {
  return missions.map((m) =>
    m.id === missionId ? { ...m, completed: !m.completed } : m
  );
}

export function toggleCoachWorkout(
  workouts: CoachWorkoutItem[],
  workoutId: string
): CoachWorkoutItem[] {
  return workouts.map((w) =>
    w.id === workoutId ? { ...w, completed: !w.completed } : w
  );
}

export function markWorkoutsCompleted(
  workouts: CoachWorkoutItem[],
  completedIds: string[]
): CoachWorkoutItem[] {
  const idSet = new Set(completedIds);
  return workouts.map((w) =>
    idSet.has(w.id) ? { ...w, completed: true } : w
  );
}

export function toggleCoachLesson(
  lesson: CoachLesson | undefined
): CoachLesson | undefined {
  if (!lesson) return undefined;
  return { ...lesson, completed: !lesson.completed };
}

export function formatCoachContextSummary(
  profile: CoachProfile,
  missions: CoachMission[],
  streak: CoachStreakContext,
  nowMs: number = Date.now(),
  workouts: CoachWorkoutItem[] = [],
  lesson?: CoachLesson
): string {
  const challengeDay = computeChallengeDay(profile.startedAtMs, nowMs);
  const completedCount = missions.filter((m) => m.completed).length;
  const completedWorkouts = workouts.filter((w) => w.completed).length;

  const lines = [
    `Intake Complete: ${profile.intakeComplete ? 'YES' : 'NO'}`,
    `Coaching Session Day: ${challengeDay}`,
    `Current Clean Streak: ${streak.currentDays} days (Current Badge: ${streak.rankTitle}, Best Streak: ${Math.floor(streak.bestStreakHours / 24)} days, Total Setbacks: ${streak.totalRelapses})`,
  ];

  if (profile.intakeComplete) {
    lines.push(
      `User Age / Life Stage: ${profile.userInfo.ageOrStage}`,
      `Wake & Sleep Schedule: ${profile.userInfo.wakeSleepSchedule}`,
      `Daily Work/Study & Free Hours: ${profile.userInfo.dailySchedule}`,
      `Biggest Triggers & High-Risk Hours: ${profile.userInfo.biggestTriggers}`,
      `Current Habits & Phone Setup: ${profile.userInfo.currentHabits}`,
      `Body Stats, Height/Jawline & Fitness Level: ${profile.userInfo.bodyAndFitnessStats}`,
      `Chosen Training Archetype: ${profile.userInfo.trainingStyle}`,
      `Selected Workout Focuses: ${profile.userInfo.workoutFocuses.join(', ')}`,
      `Primary Goal: ${profile.goal || profile.userInfo.primaryGoal}`
    );
  } else {
    lines.push('User Profile Info: MISSING (User has NOT submitted their info yet)');
  }

  if (streak.recentTrigger) {
    lines.push(`Most Recent Setback Reason: ${streak.recentTrigger}`);
  }
  if (streak.recentRelapses && streak.recentRelapses.length > 0) {
    lines.push(
      `Recent Setback History: ${streak.recentRelapses
        .slice(0, 4)
        .map((r) => `${r.streakDaysAtTime}d (${r.trigger}: ${r.note})`)
        .join(' | ')}`
    );
  }
  if (streak.pastStreaks && streak.pastStreaks.length > 0) {
    lines.push(
      `Past Completed Streaks: ${streak.pastStreaks
        .slice(0, 4)
        .map((s) => `${s.rankTitle} ${s.days}d (${s.trigger})`)
        .join(' | ')}`
    );
  }
  if (
    typeof streak.workoutStreakDays === 'number' ||
    typeof streak.todayWorkoutsDone === 'number'
  ) {
    const minsToday = Math.round((streak.todayWorkoutSeconds ?? 0) / 60);
    const minsTotal = Math.round((streak.totalWorkoutSeconds ?? 0) / 60);
    lines.push(
      `Workout Streak: ${streak.workoutStreakDays ?? 0} consecutive days · Exercises today: ${streak.todayWorkoutsDone ?? 0} (${minsToday}m trained today, ${minsTotal}m total) · Level ${streak.level ?? 1} (${streak.totalXp ?? 0} XP)${
        typeof streak.recentAvgUrge === 'number'
          ? ` · 7-day avg urge: ${streak.recentAvgUrge}/5`
          : ''
      }`
    );
  }
  if (streak.recentCheckIns && streak.recentCheckIns.length > 0) {
    lines.push(
      `Recent Daily Check-Ins: ${streak.recentCheckIns
        .slice(0, 4)
        .map(
          (c) =>
            `${c.dateKey}: mood=${c.mood}, urge=${c.urgeLevel}/5, exercises=${c.workoutsDone}, time=${Math.round((c.workoutSeconds ?? 0) / 60)}m${
              c.note ? ` (${c.note.slice(0, 60)})` : ''
            }`
        )
        .join(' | ')}`
    );
  }
  if (streak.difficultyTierName) {
    lines.push(
      `Auto-Scaled Workout Difficulty Tier: ${streak.difficultyTierName} (${streak.difficultyIntensityLabel ?? 'Base pace'})`
    );
  }
  if (streak.progressPhotosSummary) {
    lines.push(`Private Progress Photo Vault: ${streak.progressPhotosSummary}`);
  }
  if (profile.knownFacts.length > 0) {
    lines.push(`Additional Learned Facts: ${profile.knownFacts.join(' | ')}`);
  }
  if (profile.photoInsights.length > 0) {
    lines.push(`Photo Observations: ${profile.photoInsights.join(' | ')}`);
  }
  if (missions.length > 0) {
    lines.push(
      `Current Daily Missions (${completedCount}/${missions.length} done): ${missions
        .map((m) => `[${m.completed ? 'x' : ' '}] (${m.category}) ${m.title}`)
        .join('; ')}`
    );
  }
  if (workouts.length > 0) {
    lines.push(
      `Current Guided Workouts (${completedWorkouts}/${workouts.length} done): ${workouts
        .map((w) => `[${w.completed ? 'x' : ' '}] (${w.focus}) ${w.title} - ${w.repsLabel}`)
        .join('; ')}`
    );
  }
  if (lesson) {
    lines.push(
      `Current Daily Lesson (${lesson.completed ? 'completed' : 'pending'}): ${lesson.title} (${lesson.archetype})`
    );
  }

  return lines.join('\n');
}
