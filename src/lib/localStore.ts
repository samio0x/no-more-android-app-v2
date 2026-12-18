import type {
  RelapseLogItem,
  StreakRecordItem,
  TrackerState,
} from './streakEngine';
import {
  createInitialCoachState,
  emptyCoachUserInfo,
  normalizeTrainingArchetype,
  type CoachState,
} from './coachEngine';
import type { DailyCheckIn } from './checkinEngine';
import {
  defaultReminderSettings,
  normalizeReminderTime,
  type ReminderSettings,
} from './reminders';

const STORAGE_KEY = 'nopmo_tracker_v5';
const LEGACY_KEYS = ['nopmo_tracker_v4', 'nopmo_tracker_v3'] as const;
const COACH_STORAGE_KEY = 'nopmo_coach_v3';

const LEGACY_SEED_NOTES = new Set([
  'Stayed consistent with posture drills and phone docked early.',
  'Mild evening restlessness cleared after squats & chin lifts.',
]);

export interface LocalStorePayload {
  tracker: TrackerState;
  streaks: StreakRecordItem[];
  logs: RelapseLogItem[];
  checkIns: DailyCheckIn[];
  reminders: ReminderSettings;
  theme: 'dark' | 'light';
}

export function buildEmptyStore(nowMs: number = Date.now()): LocalStorePayload {
  return {
    tracker: {
      currentStreakStartMs: nowMs,
      bestStreakHours: 0,
      totalRelapses: 0,
    },
    streaks: [],
    logs: [],
    checkIns: [],
    reminders: defaultReminderSettings(),
    theme: 'dark',
  };
}

export function stripLegacySeedData(
  parsed: Partial<LocalStorePayload>,
  nowMs: number = Date.now()
): LocalStorePayload {
  const empty = buildEmptyStore(nowMs);

  const realStreaks = Array.isArray(parsed.streaks)
    ? parsed.streaks.filter((s) => !String(s?.id ?? '').startsWith('seed_'))
    : [];

  const realLogs = Array.isArray(parsed.logs)
    ? parsed.logs.filter((l) => !String(l?.id ?? '').startsWith('seed_'))
    : [];

  const realCheckIns = Array.isArray(parsed.checkIns)
    ? parsed.checkIns
        .filter((c) => !LEGACY_SEED_NOTES.has(String(c?.note ?? '').trim()))
        .map((c) => ({
          ...c,
          workoutSeconds: Math.max(0, Math.round(Number(c.workoutSeconds ?? 0))),
          lessonDone: Boolean(c.lessonDone),
        }))
    : [];

  const hasOnlySeedTracker =
    parsed.tracker?.bestStreakHours === 25 * 24 &&
    parsed.tracker?.totalRelapses === 2 &&
    realStreaks.length === 0 &&
    realLogs.length === 0;

  return {
    tracker:
      parsed.tracker && !hasOnlySeedTracker ? parsed.tracker : empty.tracker,
    streaks: realStreaks,
    logs: realLogs,
    checkIns: realCheckIns,
    reminders: parsed.reminders
      ? {
          enabled: Boolean(parsed.reminders.enabled),
          timeHHMM: normalizeReminderTime(parsed.reminders.timeHHMM ?? '21:30'),
          lastFiredDateKey: String(parsed.reminders.lastFiredDateKey ?? ''),
        }
      : empty.reminders,
    theme: parsed.theme === 'light' ? 'light' : 'dark',
  };
}

export function loadLocalStore(): LocalStorePayload {
  try {
    const currentRaw = window.localStorage.getItem(STORAGE_KEY);
    if (currentRaw) {
      const parsed = JSON.parse(currentRaw) as Partial<LocalStorePayload>;
      const empty = buildEmptyStore();
      return {
        tracker: parsed.tracker ?? empty.tracker,
        streaks: Array.isArray(parsed.streaks) ? parsed.streaks : [],
        logs: Array.isArray(parsed.logs) ? parsed.logs : [],
        checkIns: Array.isArray(parsed.checkIns)
          ? parsed.checkIns.map((c) => ({
              ...c,
              workoutSeconds: Math.max(
                0,
                Math.round(Number(c.workoutSeconds ?? 0))
              ),
              lessonDone: Boolean(c.lessonDone),
            }))
          : [],
        reminders: parsed.reminders
          ? {
              enabled: Boolean(parsed.reminders.enabled),
              timeHHMM: normalizeReminderTime(
                parsed.reminders.timeHHMM ?? '21:30'
              ),
              lastFiredDateKey: String(parsed.reminders.lastFiredDateKey ?? ''),
            }
          : empty.reminders,
        theme: parsed.theme === 'light' ? 'light' : 'dark',
      };
    }

    for (const legacyKey of LEGACY_KEYS) {
      const legacyRaw = window.localStorage.getItem(legacyKey);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw) as Partial<LocalStorePayload>;
        const cleaned = stripLegacySeedData(parsed);
        saveLocalStore(cleaned);
        return cleaned;
      }
    }

    const empty = buildEmptyStore();
    saveLocalStore(empty);
    return empty;
  } catch {
    return buildEmptyStore();
  }
}

export function saveLocalStore(payload: LocalStorePayload): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors in restricted browsing modes
  }
}

export function loadCoachStore(): CoachState {
  try {
    const raw = window.localStorage.getItem(COACH_STORAGE_KEY);
    if (!raw) {
      const seed = createInitialCoachState();
      saveCoachStore(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<CoachState>;
    const seed = createInitialCoachState();
    const intakeComplete = Boolean(parsed.profile?.intakeComplete);
    const defaultInfo = emptyCoachUserInfo();
    const trainingStyle = normalizeTrainingArchetype(
      parsed.profile?.userInfo?.trainingStyle
    );
    return {
      profile: {
        intakeComplete,
        userInfo: {
          ...defaultInfo,
          ...(parsed.profile?.userInfo ?? {}),
          trainingStyle,
          workoutFocuses: Array.isArray(parsed.profile?.userInfo?.workoutFocuses)
            ? parsed.profile!.userInfo!.workoutFocuses
            : defaultInfo.workoutFocuses,
        },
        goal: typeof parsed.profile?.goal === 'string' ? parsed.profile.goal : '',
        knownFacts: Array.isArray(parsed.profile?.knownFacts)
          ? parsed.profile.knownFacts
          : [],
        photoInsights: Array.isArray(parsed.profile?.photoInsights)
          ? parsed.profile.photoInsights
          : [],
        startedAtMs:
          typeof parsed.profile?.startedAtMs === 'number'
            ? parsed.profile.startedAtMs
            : seed.profile.startedAtMs,
      },
      missions:
        intakeComplete && Array.isArray(parsed.missions) ? parsed.missions : [],
      workouts:
        intakeComplete && Array.isArray(parsed.workouts) ? parsed.workouts : [],
      lesson:
        intakeComplete && parsed.lesson && parsed.lesson.title
          ? {
              ...parsed.lesson,
              archetype: normalizeTrainingArchetype(parsed.lesson.archetype),
              xpReward: Number(parsed.lesson.xpReward || 50),
              completed: Boolean(parsed.lesson.completed),
            }
          : undefined,
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      lastRoutineDateKey:
        typeof parsed.lastRoutineDateKey === 'string'
          ? parsed.lastRoutineDateKey
          : seed.lastRoutineDateKey,
    };
  } catch {
    return createInitialCoachState();
  }
}

export function saveCoachStore(state: CoachState): void {
  try {
    window.localStorage.setItem(COACH_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}
