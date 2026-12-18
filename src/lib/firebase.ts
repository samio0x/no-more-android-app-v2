import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  MAX_NOTE_LENGTH,
  MAX_TRIGGER_LENGTH,
  type RelapseLogItem,
  type StreakRecordItem,
  type TrackerState,
} from './streakEngine';
import {
  createInitialCoachState,
  emptyCoachUserInfo,
  normalizeTrainingArchetype,
  normalizeWorkoutFocus,
  type CoachLesson,
  type CoachMission,
  type CoachState,
  type CoachWorkoutItem,
} from './coachEngine';
import {
  MAX_CHECKIN_NOTE_LENGTH,
  normalizeCheckInMood,
  type DailyCheckIn,
} from './checkinEngine';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeToAuth(
  callback: (user: User | null) => void
): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGooglePopup(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function sanitizeCoachStateForCloud(uid: string, coach: CoachState) {
  const info = coach.profile.userInfo ?? emptyCoachUserInfo();
  const trainingStyle = normalizeTrainingArchetype(info.trainingStyle);
  const lessonPayload = coach.lesson
    ? {
        id: String(coach.lesson.id).slice(0, 64),
        title: String(coach.lesson.title).slice(0, 90),
        summary: String(coach.lesson.summary).slice(0, 220),
        actionStep: String(coach.lesson.actionStep).slice(0, 140),
        archetype: normalizeTrainingArchetype(coach.lesson.archetype),
        xpReward: Math.min(100, Math.max(25, Math.round(Number(coach.lesson.xpReward || 50)))),
        completed: Boolean(coach.lesson.completed),
      }
    : {
        id: '',
        title: '',
        summary: '',
        actionStep: '',
        archetype: trainingStyle,
        xpReward: 50,
        completed: false,
      };

  return {
    ownerId: uid,
    intakeComplete: Boolean(coach.profile.intakeComplete),
    goal: String(coach.profile.goal ?? '').slice(0, 160),
    startedAtMs: Math.max(0, Number(coach.profile.startedAtMs ?? Date.now())),
    userInfo: {
      ageOrStage: String(info.ageOrStage ?? '').slice(0, 140),
      wakeSleepSchedule: String(info.wakeSleepSchedule ?? '').slice(0, 140),
      dailySchedule: String(info.dailySchedule ?? '').slice(0, 220),
      biggestTriggers: String(info.biggestTriggers ?? '').slice(0, 220),
      currentHabits: String(info.currentHabits ?? '').slice(0, 220),
      bodyAndFitnessStats: String(info.bodyAndFitnessStats ?? '').slice(0, 220),
      trainingStyle,
      workoutFocuses: (Array.isArray(info.workoutFocuses) ? info.workoutFocuses : [])
        .slice(0, 3)
        .map((f) => normalizeWorkoutFocus(f)),
      primaryGoal: String(info.primaryGoal ?? '').slice(0, 160),
    },
    knownFacts: (coach.profile.knownFacts ?? [])
      .slice(0, 12)
      .map((f) => String(f).slice(0, 120)),
    photoInsights: (coach.profile.photoInsights ?? [])
      .slice(0, 6)
      .map((p) => String(p).slice(0, 160)),
    missions: (coach.missions ?? []).slice(0, 4).map((m) => ({
      id: String(m.id).slice(0, 64),
      title: String(m.title).slice(0, 110),
      category: String(m.category).slice(0, 24),
      completed: Boolean(m.completed),
    })),
    workouts: (coach.workouts ?? []).slice(0, 6).map((w) => ({
      id: String(w.id).slice(0, 64),
      title: String(w.title).slice(0, 80),
      focus: normalizeWorkoutFocus(w.focus),
      durationSeconds: Math.min(180, Math.max(15, Math.round(Number(w.durationSeconds || 40)))),
      restSeconds: Math.min(60, Math.max(10, Math.round(Number(w.restSeconds || 15)))),
      repsLabel: String(w.repsLabel ?? '40s').slice(0, 32),
      cue: String(w.cue ?? '').slice(0, 160),
      completed: Boolean(w.completed),
    })),
    lesson: lessonPayload,
    // Never store raw base64 images inside Firestore docs
    messages: (coach.messages ?? []).slice(-12).map((msg) => ({
      id: String(msg.id).slice(0, 64),
      role: msg.role === 'user' ? 'user' : 'coach',
      text: String(msg.text ?? '').slice(0, 800),
      createdAtMs: Number(msg.createdAtMs ?? Date.now()),
    })),
  };
}

function hydrateCoachStateFromCloud(
  raw: Record<string, unknown>,
  fallback: CoachState
): CoachState {
  const seed = createInitialCoachState();
  const defaultInfo = emptyCoachUserInfo();
  const rawInfo = (raw.userInfo ?? {}) as Record<string, unknown>;
  const intakeComplete = Boolean(raw.intakeComplete);
  const trainingStyle = normalizeTrainingArchetype(rawInfo.trainingStyle);

  const rawFocuses = Array.isArray(rawInfo.workoutFocuses)
    ? rawInfo.workoutFocuses.map((f) => normalizeWorkoutFocus(f))
    : defaultInfo.workoutFocuses;

  const missions: CoachMission[] =
    intakeComplete && Array.isArray(raw.missions)
      ? raw.missions.map((m, idx) => {
          const item = (m ?? {}) as Record<string, unknown>;
          return {
            id: String(item.id ?? `cloud_m_${idx}`),
            title: String(item.title ?? ''),
            category: String(item.category ?? 'Routine'),
            completed: Boolean(item.completed),
          };
        })
      : [];

  const workouts: CoachWorkoutItem[] =
    intakeComplete && Array.isArray(raw.workouts)
      ? raw.workouts.map((w, idx) => {
          const item = (w ?? {}) as Record<string, unknown>;
          return {
            id: String(item.id ?? `cloud_w_${idx}`),
            title: String(item.title ?? ''),
            focus: normalizeWorkoutFocus(item.focus),
            durationSeconds: Number(item.durationSeconds ?? 40),
            restSeconds: Number(item.restSeconds ?? 15),
            repsLabel: String(item.repsLabel ?? '40s'),
            cue: String(item.cue ?? ''),
            completed: Boolean(item.completed),
          };
        })
      : [];

  const rawLesson = (raw.lesson ?? null) as Record<string, unknown> | null;
  const lesson: CoachLesson | undefined =
    intakeComplete &&
    rawLesson &&
    typeof rawLesson.title === 'string' &&
    rawLesson.title.trim().length > 0
      ? {
          id: String(rawLesson.id ?? 'cloud_lesson'),
          title: rawLesson.title,
          summary: String(rawLesson.summary ?? ''),
          actionStep: String(rawLesson.actionStep ?? ''),
          archetype: normalizeTrainingArchetype(rawLesson.archetype ?? trainingStyle),
          xpReward: Number(rawLesson.xpReward ?? 50),
          completed: Boolean(rawLesson.completed),
        }
      : undefined;

  const messages = Array.isArray(raw.messages)
    ? raw.messages.map((m, idx) => {
        const item = (m ?? {}) as Record<string, unknown>;
        return {
          id: String(item.id ?? `cloud_msg_${idx}`),
          role: (item.role === 'user' ? 'user' : 'coach') as 'user' | 'coach',
          text: String(item.text ?? ''),
          createdAtMs: Number(item.createdAtMs ?? Date.now()),
        };
      })
    : fallback.messages;

  return {
    profile: {
      intakeComplete,
      userInfo: {
        ageOrStage: String(rawInfo.ageOrStage ?? ''),
        wakeSleepSchedule: String(rawInfo.wakeSleepSchedule ?? ''),
        dailySchedule: String(rawInfo.dailySchedule ?? ''),
        biggestTriggers: String(rawInfo.biggestTriggers ?? ''),
        currentHabits: String(rawInfo.currentHabits ?? ''),
        bodyAndFitnessStats: String(rawInfo.bodyAndFitnessStats ?? ''),
        trainingStyle,
        workoutFocuses: Array.from(new Set(rawFocuses)),
        primaryGoal: String(rawInfo.primaryGoal ?? ''),
      },
      goal: String(raw.goal ?? ''),
      knownFacts: Array.isArray(raw.knownFacts)
        ? raw.knownFacts.map((x) => String(x))
        : [],
      photoInsights: Array.isArray(raw.photoInsights)
        ? raw.photoInsights.map((x) => String(x))
        : [],
      startedAtMs: Number(raw.startedAtMs ?? seed.profile.startedAtMs),
    },
    missions,
    workouts,
    lesson,
    messages,
    lastRoutineDateKey: fallback.lastRoutineDateKey,
  };
}

export async function ensureAndLoadCloudUserData(
  user: User,
  localFallback: {
    tracker: TrackerState;
    streaks: StreakRecordItem[];
    logs: RelapseLogItem[];
    checkIns: DailyCheckIn[];
    coachState: CoachState;
  }
): Promise<{
  tracker: TrackerState;
  streaks: StreakRecordItem[];
  logs: RelapseLogItem[];
  checkIns: DailyCheckIn[];
  coachState: CoachState;
}> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  let tracker: TrackerState;

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      tracker = { ...localFallback.tracker };
      await setDoc(userRef, {
        uid: user.uid,
        currentStreakStartMs: tracker.currentStreakStartMs,
        bestStreakHours: tracker.bestStreakHours,
        totalRelapses: Math.max(0, Math.floor(tracker.totalRelapses)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = snap.data();
      tracker = {
        currentStreakStartMs: Number(data.currentStreakStartMs ?? Date.now()),
        bestStreakHours: Number(data.bestStreakHours ?? 0),
        totalRelapses: Number(data.totalRelapses ?? 0),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const streaksPath = `users/${user.uid}/streaks`;
  let streaks: StreakRecordItem[] = [];
  try {
    const q = query(
      collection(db, 'users', user.uid, 'streaks'),
      where('ownerId', '==', user.uid),
      orderBy('endedAtMs', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    streaks = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        startedAtMs: Number(data.startedAtMs ?? 0),
        endedAtMs: Number(data.endedAtMs ?? 0),
        durationHours: Number(data.durationHours ?? 0),
        rankTitle: String(data.rankTitle ?? 'Clown'),
        trigger: String(data.trigger ?? 'Other'),
        createdAtMs:
          data.createdAt && typeof data.createdAt.toMillis === 'function'
            ? data.createdAt.toMillis()
            : Number(data.endedAtMs ?? Date.now()),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, streaksPath);
  }

  const logsPath = `users/${user.uid}/logs`;
  let logs: RelapseLogItem[] = [];
  try {
    const q = query(
      collection(db, 'users', user.uid, 'logs'),
      where('ownerId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    logs = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        trigger: String(data.trigger ?? 'Other'),
        note: String(data.note ?? ''),
        streakDaysAtTime: Number(data.streakDaysAtTime ?? 0),
        createdAtMs:
          data.createdAt && typeof data.createdAt.toMillis === 'function'
            ? data.createdAt.toMillis()
            : Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, logsPath);
  }

  const checkInsPath = `users/${user.uid}/checkins`;
  let checkIns: DailyCheckIn[] = [];
  try {
    const q = query(
      collection(db, 'users', user.uid, 'checkins'),
      where('ownerId', '==', user.uid),
      orderBy('dateKey', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    checkIns = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        dateKey: String(data.dateKey ?? d.id),
        urgeLevel: Math.min(5, Math.max(1, Math.round(Number(data.urgeLevel ?? 1)))),
        mood: normalizeCheckInMood(data.mood),
        workoutsDone: Math.max(0, Math.round(Number(data.workoutsDone ?? 0))),
        workoutSeconds: Math.max(0, Math.min(14400, Math.round(Number(data.workoutSeconds ?? 0)))),
        lessonDone: Boolean(data.lessonDone),
        note: String(data.note ?? ''),
        createdAtMs:
          data.createdAt && typeof data.createdAt.toMillis === 'function'
            ? data.createdAt.toMillis()
            : Date.now(),
        updatedAtMs:
          data.updatedAt && typeof data.updatedAt.toMillis === 'function'
            ? data.updatedAt.toMillis()
            : Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, checkInsPath);
  }

  const coachPath = `users/${user.uid}/coach/state`;
  let coachState: CoachState = localFallback.coachState;
  try {
    const coachRef = doc(db, 'users', user.uid, 'coach', 'state');
    const coachSnap = await getDoc(coachRef);
    if (!coachSnap.exists()) {
      if (localFallback.coachState.profile.intakeComplete) {
        await setDoc(coachRef, {
          ...sanitizeCoachStateForCloud(user.uid, localFallback.coachState),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      coachState = hydrateCoachStateFromCloud(
        coachSnap.data() as Record<string, unknown>,
        localFallback.coachState
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, coachPath);
  }

  return { tracker, streaks, logs, checkIns, coachState };
}

export async function saveCloudTrackerState(
  uid: string,
  state: TrackerState
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      currentStreakStartMs: state.currentStreakStartMs,
      bestStreakHours: state.bestStreakHours,
      totalRelapses: Math.max(0, Math.floor(state.totalRelapses)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCloudCoachState(
  uid: string,
  coachState: CoachState
): Promise<void> {
  const path = `users/${uid}/coach/state`;
  const coachRef = doc(db, 'users', uid, 'coach', 'state');
  try {
    const payload = sanitizeCoachStateForCloud(uid, coachState);
    const existingSnap = await getDoc(coachRef);
    if (!existingSnap.exists()) {
      await setDoc(coachRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(coachRef, {
        intakeComplete: payload.intakeComplete,
        goal: payload.goal,
        startedAtMs: payload.startedAtMs,
        userInfo: payload.userInfo,
        knownFacts: payload.knownFacts,
        photoInsights: payload.photoInsights,
        missions: payload.missions,
        workouts: payload.workouts,
        lesson: payload.lesson,
        messages: payload.messages,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudDailyCheckIn(
  uid: string,
  entry: DailyCheckIn
): Promise<void> {
  const path = `users/${uid}/checkins/${entry.dateKey}`;
  const ref = doc(db, 'users', uid, 'checkins', entry.dateKey);
  try {
    const existingSnap = await getDoc(ref);
    const cleanUrge = Math.min(5, Math.max(1, Math.round(entry.urgeLevel)));
    const cleanMood = normalizeCheckInMood(entry.mood);
    const cleanWorkouts = Math.min(50, Math.max(0, Math.round(entry.workoutsDone)));
    const cleanSeconds = Math.min(14400, Math.max(0, Math.round(entry.workoutSeconds ?? 0)));
    const cleanLessonDone = Boolean(entry.lessonDone);
    const cleanNote = entry.note.slice(0, MAX_CHECKIN_NOTE_LENGTH);

    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        dateKey: entry.dateKey,
        urgeLevel: cleanUrge,
        mood: cleanMood,
        workoutsDone: cleanWorkouts,
        workoutSeconds: cleanSeconds,
        lessonDone: cleanLessonDone,
        note: cleanNote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        urgeLevel: cleanUrge,
        mood: cleanMood,
        workoutsDone: cleanWorkouts,
        workoutSeconds: cleanSeconds,
        lessonDone: cleanLessonDone,
        note: cleanNote,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addCloudStreakRecord(
  uid: string,
  record: StreakRecordItem
): Promise<void> {
  const path = `users/${uid}/streaks/${record.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'streaks', record.id), {
      ownerId: uid,
      startedAtMs: record.startedAtMs,
      endedAtMs: record.endedAtMs,
      durationHours: record.durationHours,
      rankTitle: record.rankTitle.slice(0, 60),
      trigger: record.trigger.slice(0, MAX_TRIGGER_LENGTH),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function addCloudRelapseLog(
  uid: string,
  log: RelapseLogItem
): Promise<void> {
  const path = `users/${uid}/logs/${log.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'logs', log.id), {
      ownerId: uid,
      trigger: log.trigger.slice(0, MAX_TRIGGER_LENGTH),
      note: log.note.slice(0, MAX_NOTE_LENGTH),
      streakDaysAtTime: log.streakDaysAtTime,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudRelapseLog(
  uid: string,
  logId: string
): Promise<void> {
  const path = `users/${uid}/logs/${logId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'logs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
