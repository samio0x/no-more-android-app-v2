import { useEffect, useRef, useState } from 'react';
import { Bell, ClipboardCheck, Dumbbell, Flame, Menu, ShieldAlert } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ensureAndLoadCloudUserData,
  saveCloudCoachState,
  signInWithGooglePopup,
  signOutUser,
  subscribeToAuth,
  upsertCloudDailyCheckIn,
} from './lib/firebase';
import {
  loadCoachStore,
  loadLocalStore,
  saveCoachStore,
  saveLocalStore,
} from './lib/localStore';
import {
  type RelapseLogItem,
  type StreakRecordItem,
  type TrackerState,
} from './lib/streakEngine';
import {
  markWorkoutsCompleted,
  resetDailyChecksIfNewDay,
  toggleCoachLesson,
  type CoachState,
  type CoachWorkoutItem,
} from './lib/coachEngine';
import {
  computeWorkoutStreakSummary,
  formatDurationCompact,
  recordWorkoutSessionCheckIn,
  toggleLessonCompletionCheckIn,
  toLocalDateKey,
  upsertDailyCheckIn,
  type CheckInMood,
  type DailyCheckIn,
} from './lib/checkinEngine';
import {
  buildExerciseReminderContent,
  formatReminderTimeLabel,
  shouldTriggerReminder,
  type ReminderSettings,
} from './lib/reminders';
import {
  ensureNotificationPermission,
  sendTestExerciseNotification,
  showSystemNotification,
  syncNativeExerciseReminderSchedule,
} from './lib/exerciseNotifications';
import {
  deleteProgressPhoto,
  loadProgressPhotos,
  normalizePhotoCategory,
  saveProgressPhoto,
  sortProgressPhotosDesc,
  summarizeProgressPhotoTimeline,
  type ProgressPhotoCategory,
  type ProgressPhotoEntry,
} from './lib/progressPhotos';
import { computeWorkoutDifficultyTier } from './lib/workoutScaling';
import type { PhotoAttachment } from './lib/imageUpload';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CoachView } from './components/CoachView';
import { BadgeDrawer } from './components/BadgeDrawer';
import { WorkoutPlayerModal } from './components/WorkoutPlayerModal';
import { DailyCheckInModal } from './components/DailyCheckInModal';
import { AnalyticsView } from './components/AnalyticsView';
import { ProgressPhotosView } from './components/ProgressPhotosView';
import { PanicSosModal } from './components/PanicSosModal';
import { OfflineBanner } from './components/PWAInstallButton';

function NoMoreApp() {
  const [initialStore] = useState(() => loadLocalStore());
  const [tracker, setTracker] = useState<TrackerState>(initialStore.tracker);
  const [streaks, setStreaks] = useState<StreakRecordItem[]>(initialStore.streaks);
  const [logs, setLogs] = useState<RelapseLogItem[]>(initialStore.logs);
  const [checkIns, setCheckIns] = useState<DailyCheckIn[]>(initialStore.checkIns);
  const [reminders, setReminders] = useState<ReminderSettings>(
    initialStore.reminders
  );
  const [theme, setTheme] = useState<'dark' | 'light'>(initialStore.theme);
  const [coachState, setCoachState] = useState<CoachState>(() => loadCoachStore());

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'coach' | 'analytics' | 'photos'>('coach');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [checkInModalOpen, setCheckInModalOpen] = useState(false);
  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [reminderBannerOpen, setReminderBannerOpen] = useState(false);
  const [forceIntakeTick, setForceIntakeTick] = useState(0);
  const [externalUrgeRescueTick, setExternalUrgeRescueTick] = useState(0);
  const [externalPhotoCheck, setExternalPhotoCheck] = useState<{
    photo: PhotoAttachment;
    note: string;
    tick: number;
  } | null>(null);
  const [progressPhotos, setProgressPhotos] = useState<ProgressPhotoEntry[]>([]);
  const [workoutPlayerItems, setWorkoutPlayerItems] = useState<
    CoachWorkoutItem[] | null
  >(null);

  const lastSyncedCoachJsonRef = useRef<string>('');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    saveLocalStore({
      tracker,
      streaks,
      logs,
      checkIns,
      reminders,
      theme,
    });
  }, [tracker, streaks, logs, checkIns, reminders, theme]);

  useEffect(() => {
    saveCoachStore(coachState);
  }, [coachState]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 20_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    void loadProgressPhotos().then((items) => {
      if (active) setProgressPhotos(items);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToAuth((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    setAuthBusy(true);
    ensureAndLoadCloudUserData(user, {
      tracker,
      streaks,
      logs,
      checkIns,
      coachState,
    })
      .then((cloudData) => {
        if (cancelled) return;
        setTracker(cloudData.tracker);
        setStreaks(cloudData.streaks);
        setLogs(cloudData.logs);
        if (cloudData.checkIns.length > 0) {
          setCheckIns(cloudData.checkIns);
        }
        lastSyncedCoachJsonRef.current = JSON.stringify(cloudData.coachState);
        setCoachState(cloudData.coachState);
      })
      .catch((err) => {
        if (!cancelled) {
          setStatusNotice(
            err instanceof Error ? err.message : 'Unable to sync cloud data.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setAuthBusy(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid]);

  useEffect(() => {
    if (!authReady || !user || !coachState.profile.intakeComplete) return;
    const serialized = JSON.stringify(coachState);
    if (serialized === lastSyncedCoachJsonRef.current) return;

    const timer = window.setTimeout(() => {
      void saveCloudCoachState(user.uid, coachState)
        .then(() => {
          lastSyncedCoachJsonRef.current = serialized;
        })
        .catch(() => {
          // Non-fatal background sync error; localStore preserves state
        });
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [authReady, user, coachState]);

  const workoutSummary = computeWorkoutStreakSummary(checkIns, nowMs);
  const difficultyTier = computeWorkoutDifficultyTier(
    workoutSummary.activeStreakDays,
    workoutSummary.workoutStreakDays
  );
  const todayKey = toLocalDateKey(nowMs);
  const todayCheckIn = checkIns.find((c) => c.dateKey === todayKey);

  const totalWorkouts = coachState.workouts.length;
  const completedWorkouts = coachState.workouts.filter((w) => w.completed).length;
  const remainingWorkouts = Math.max(0, totalWorkouts - completedWorkouts);
  const nextExerciseTitle = coachState.workouts.find((w) => !w.completed)?.title;

  useEffect(() => {
    if (!coachState.profile.intakeComplete) return;
    if (coachState.lastRoutineDateKey !== todayKey) {
      setCoachState((prev) => resetDailyChecksIfNewDay(prev, todayKey));
    }
  }, [
    todayKey,
    coachState.profile.intakeComplete,
    coachState.lastRoutineDateKey,
  ]);

  useEffect(() => {
    if (
      shouldTriggerReminder(
        reminders,
        nowMs,
        todayKey,
        workoutSummary.checkedInToday,
        {
          totalWorkouts,
          completedWorkouts,
          nextExerciseTitle,
          activeStreakDays: workoutSummary.activeStreakDays,
        }
      )
    ) {
      setReminders((prev) => ({ ...prev, lastFiredDateKey: todayKey }));
      setReminderBannerOpen(true);

      const content = buildExerciseReminderContent({
        remainingWorkouts,
        totalWorkouts,
        nextExerciseTitle,
        activeStreakDays: workoutSummary.activeStreakDays,
      });
      void showSystemNotification(content.title, content.body);
    }
  }, [
    reminders,
    nowMs,
    todayKey,
    workoutSummary.checkedInToday,
    workoutSummary.activeStreakDays,
    totalWorkouts,
    completedWorkouts,
    remainingWorkouts,
    nextExerciseTitle,
  ]);

  useEffect(() => {
    void syncNativeExerciseReminderSchedule(
      reminders,
      {
        remainingWorkouts,
        totalWorkouts,
        nextExerciseTitle,
        activeStreakDays: workoutSummary.activeStreakDays,
      },
      nowMs
    );
  }, [
    reminders,
    remainingWorkouts,
    totalWorkouts,
    nextExerciseTitle,
    workoutSummary.activeStreakDays,
    todayKey,
  ]);

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const handleUpdateReminders = (next: ReminderSettings) => {
    const turningOn = !reminders.enabled && next.enabled;
    const timeChangedWhileOn =
      next.enabled && reminders.enabled && reminders.timeHHMM !== next.timeHHMM;
    setReminders(next);

    if (turningOn) {
      void ensureNotificationPermission().then((perm) => {
        if (perm === 'granted') {
          void syncNativeExerciseReminderSchedule(next, {
            remainingWorkouts,
            totalWorkouts,
            nextExerciseTitle,
            activeStreakDays: workoutSummary.activeStreakDays,
          });
          showNotice(
            `Exercise notifications on for ${formatReminderTimeLabel(next.timeHHMM)}.`
          );
        } else if (perm === 'denied') {
          showNotice(
            'System notifications are blocked — in-app exercise reminders stay active.'
          );
        } else {
          showNotice(
            `Exercise reminder set for ${formatReminderTimeLabel(next.timeHHMM)}.`
          );
        }
      });
    } else if (timeChangedWhileOn) {
      showNotice(
        `Exercise reminder updated to ${formatReminderTimeLabel(next.timeHHMM)}.`
      );
    }
  };

  const handleSendTestNotification = () => {
    void sendTestExerciseNotification({
      remainingWorkouts,
      totalWorkouts,
      nextExerciseTitle,
      activeStreakDays: workoutSummary.activeStreakDays,
      timeHHMM: reminders.timeHHMM,
    }).then((res) => {
      showNotice(res.statusMessage);
    });
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGooglePopup();
      showNotice('Signed in and synced.');
    } catch (err) {
      showNotice(
        err instanceof Error ? err.message : 'Sign in was cancelled or failed.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
      showNotice('Signed out.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveDailyCheckIn = (input: {
    urgeLevel: number;
    mood: CheckInMood;
    note: string;
  }) => {
    const result = upsertDailyCheckIn(checkIns, input, Date.now());
    if (!result.valid || !result.updatedEntry) {
      if (result.error) showNotice(result.error);
      return;
    }

    setCheckIns(result.nextCheckIns);
    setReminderBannerOpen(false);
    showNotice('Daily check-in saved — streak updated.');

    if (user) {
      void upsertCloudDailyCheckIn(user.uid, result.updatedEntry).catch(() => {});
    }
  };

  const handleAddProgressPhoto = async (input: {
    category: ProgressPhotoCategory;
    label: string;
    dataUrl: string;
    note: string;
    streakDaysAtTime: number;
  }) => {
    const saved = await saveProgressPhoto(input);
    setProgressPhotos((prev) => sortProgressPhotosDesc([saved, ...prev]));
    showNotice('Progress photo saved privately on this device.');
  };

  const handleSaveCoachPhotoToVault = (photo: PhotoAttachment, note: string = '') => {
    void saveProgressPhoto({
      category: normalizePhotoCategory(photo.label),
      label: photo.label,
      dataUrl: photo.dataUrl,
      note,
      streakDaysAtTime: workoutSummary.activeStreakDays,
    }).then((saved) => {
      setProgressPhotos((prev) => sortProgressPhotosDesc([saved, ...prev]));
    });
  };

  const handleDeleteProgressPhoto = async (id: string) => {
    await deleteProgressPhoto(id);
    setProgressPhotos((prev) => prev.filter((p) => p.id !== id));
    showNotice('Photo removed from Progress Photos.');
  };

  const handleStartSosPhysicalReset = () => {
    setWorkoutPlayerItems([
      {
        id: 'sos_pushups',
        title: 'Explosive Pushups',
        focus: 'Home Workout',
        durationSeconds: 45,
        restSeconds: 15,
        repsLabel: '20-25 reps',
        cue: 'Channel restless energy straight into crisp full-depth pushups.',
        completed: false,
      },
      {
        id: 'sos_wall_sit',
        title: 'Deep Squat / Wall Sit Hold',
        focus: 'Height & Posture',
        durationSeconds: 45,
        restSeconds: 10,
        repsLabel: '45s hold',
        cue: 'Keep spine tall against the wall and breathe slowly through your nose.',
        completed: false,
      },
    ]);
  };

  return (
    <div className="min-h-[100dvh] w-full bg-slate-200 dark:bg-[#050506] text-slate-900 dark:text-white sm:py-4 sm:px-3 flex justify-center items-start sm:items-center">
      <div
        data-testid="phone-shell"
        className="relative w-full max-w-[412px] h-[100dvh] sm:h-[min(844px,calc(100dvh-2rem))] bg-slate-50 dark:bg-black sm:rounded-[30px] sm:border sm:border-slate-300 dark:sm:border-neutral-800 sm:shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Clean Single-Row Header: Menu + Wordmark + Urge SOS + Streak Counter */}
        <header className="shrink-0 z-30 h-[56px] border-b border-slate-200 dark:border-neutral-900 bg-white/95 dark:bg-[#161719]/95 backdrop-blur-md px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-neutral-800 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">
              No More
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSosModalOpen(true)}
              aria-label="Open Urge SOS reset"
              className="min-h-[36px] px-2.5 py-1 rounded-xl bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/40 text-rose-600 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1 shrink-0 transition-colors"
            >
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>SOS</span>
            </button>

            <button
              type="button"
              onClick={() => setCheckInModalOpen(true)}
              aria-label={`Streak counter: ${workoutSummary.activeStreakDays} days`}
              className="min-h-[40px] px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-neutral-800 flex items-center gap-1.5 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white shrink-0 transition-colors"
            >
              <Flame className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{workoutSummary.activeStreakDays}d</span>
            </button>
          </div>
        </header>

        <OfflineBanner />

        {reminderBannerOpen && (
          <div role="status" className="shrink-0 px-4 pt-2.5">
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className="truncate font-medium">
                  {remainingWorkouts > 0
                    ? `Time to train · ${remainingWorkouts} ${remainingWorkouts === 1 ? 'exercise' : 'exercises'} left`
                    : `Daily training reminder (${formatReminderTimeLabel(reminders.timeHHMM)})`}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {remainingWorkouts > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setReminderBannerOpen(false);
                      setWorkoutPlayerItems(
                        coachState.workouts.filter((w) => !w.completed)
                      );
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#084E53] text-white font-semibold inline-flex items-center gap-1"
                  >
                    <Dumbbell className="w-3 h-3" />
                    Train
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCheckInModalOpen(true)}
                    className="px-2.5 py-1 rounded-lg bg-[#084E53] text-white font-semibold inline-flex items-center gap-1"
                  >
                    <ClipboardCheck className="w-3 h-3" />
                    Check-In
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReminderBannerOpen(false)}
                  className="underline text-[11px]"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}

        {statusNotice && (
          <div role="status" className="shrink-0 px-4 pt-3">
            <div className="rounded-xl border border-teal-500/35 bg-[#084E53]/15 dark:bg-[#084E53]/50 px-3.5 py-2 text-xs font-medium text-teal-800 dark:text-teal-100 flex items-center justify-between gap-3">
              <span className="leading-snug">{statusNotice}</span>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                className="underline whitespace-nowrap shrink-0"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Full-Height Viewport (AI Coach, Analytics, or Progress Photos) */}
        <main className="flex-1 min-h-0 overflow-y-auto px-4 py-4">
          {activeTab === 'analytics' ? (
            <AnalyticsView
              checkIns={checkIns}
              workoutSummary={workoutSummary}
              onOpenCheckIn={() => setCheckInModalOpen(true)}
              onBackToCoach={() => setActiveTab('coach')}
            />
          ) : activeTab === 'photos' ? (
            <ProgressPhotosView
              photos={progressPhotos}
              activeStreakDays={workoutSummary.activeStreakDays}
              intakeComplete={coachState.profile.intakeComplete}
              onAddPhoto={handleAddProgressPhoto}
              onDeletePhoto={handleDeleteProgressPhoto}
              onSendPhotoToCoach={(photo, note) => {
                setExternalPhotoCheck({ photo, note, tick: Date.now() });
                setActiveTab('coach');
              }}
              onBackToCoach={() => setActiveTab('coach')}
            />
          ) : (
            <CoachView
              coachState={coachState}
              workoutSummary={workoutSummary}
              forceIntakeTick={forceIntakeTick}
              externalUrgeRescueTick={externalUrgeRescueTick}
              externalPhotoCheck={externalPhotoCheck}
              progressPhotoCount={progressPhotos.length}
              streakContext={{
                currentDays: workoutSummary.activeStreakDays,
                rankTitle: `Level ${workoutSummary.level}`,
                bestStreakHours: workoutSummary.activeStreakDays * 24,
                totalRelapses: 0,
                workoutStreakDays: workoutSummary.workoutStreakDays,
                todayWorkoutsDone: workoutSummary.workoutsToday,
                todayWorkoutSeconds: workoutSummary.workoutSecondsToday,
                totalWorkoutSeconds: workoutSummary.totalWorkoutSeconds,
                totalXp: workoutSummary.totalXp,
                level: workoutSummary.level,
                lessonCompletedToday: workoutSummary.lessonDoneToday,
                recentAvgUrge: workoutSummary.recentAvgUrge,
                difficultyTierName: difficultyTier.name,
                difficultyIntensityLabel: difficultyTier.intensityLabel,
                progressPhotosSummary: summarizeProgressPhotoTimeline(progressPhotos),
                recentCheckIns: checkIns.slice(0, 4).map((c) => ({
                  dateKey: c.dateKey,
                  mood: c.mood,
                  urgeLevel: c.urgeLevel,
                  workoutsDone: c.workoutsDone,
                  workoutSeconds: c.workoutSeconds ?? 0,
                  note: c.note,
                })),
              }}
              onUpdateCoachState={setCoachState}
              onStartGuidedWorkout={(items) => setWorkoutPlayerItems(items)}
              onSaveUploadedPhoto={handleSaveCoachPhotoToVault}
              onOpenProgressPhotos={() => setActiveTab('photos')}
              onToggleLesson={() => {
                if (!coachState.lesson) return;
                const nextCompleted = !coachState.lesson.completed;
                setCoachState((prev) => ({
                  ...prev,
                  lesson: toggleCoachLesson(prev.lesson),
                }));
                const { nextCheckIns, updatedEntry } =
                  toggleLessonCompletionCheckIn(
                    checkIns,
                    nextCompleted,
                    Date.now()
                  );
                setCheckIns(nextCheckIns);
                showNotice(
                  nextCompleted
                    ? `Daily lesson completed! +${coachState.lesson.xpReward} XP earned.`
                    : 'Daily lesson marked incomplete.'
                );
                if (user) {
                  void upsertCloudDailyCheckIn(user.uid, updatedEntry).catch(
                    () => {}
                  );
                }
              }}
              onOpenCheckIn={() => setCheckInModalOpen(true)}
              reminders={reminders}
              onUpdateReminders={handleUpdateReminders}
              onSendTestNotification={handleSendTestNotification}
            />
          )}
        </main>

        <BadgeDrawer
          open={drawerOpen}
          activeView={activeTab}
          progressPhotoCount={progressPhotos.length}
          workoutSummary={workoutSummary}
          user={user}
          authBusy={authBusy}
          theme={theme}
          reminders={reminders}
          onClose={() => setDrawerOpen(false)}
          onSelectView={setActiveTab}
          onOpenCheckIn={() => setCheckInModalOpen(true)}
          onOpenSos={() => setSosModalOpen(true)}
          onRetakeQuestions={() => {
            setActiveTab('coach');
            setForceIntakeTick((t) => t + 1);
          }}
          onToggleTheme={() =>
            setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
          }
          onUpdateReminders={handleUpdateReminders}
          onSendTestNotification={handleSendTestNotification}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
        />

        <PanicSosModal
          open={sosModalOpen}
          canAskAi={coachState.profile.intakeComplete}
          onClose={() => setSosModalOpen(false)}
          onStartPhysicalReset={handleStartSosPhysicalReset}
          onAskAiRescue={() => {
            setActiveTab('coach');
            setExternalUrgeRescueTick(Date.now());
          }}
        />

        <DailyCheckInModal
          open={checkInModalOpen}
          todayEntry={todayCheckIn}
          onClose={() => setCheckInModalOpen(false)}
          onSaveCheckIn={handleSaveDailyCheckIn}
        />

        <WorkoutPlayerModal
          open={Boolean(workoutPlayerItems && workoutPlayerItems.length > 0)}
          workouts={workoutPlayerItems ?? []}
          onClose={() => setWorkoutPlayerItems(null)}
          onCompleteSession={(completedIds, elapsedSeconds) => {
            setCoachState((prev) => ({
              ...prev,
              workouts: markWorkoutsCompleted(prev.workouts, completedIds),
            }));
            const { nextCheckIns, updatedEntry } = recordWorkoutSessionCheckIn(
              checkIns,
              Math.max(1, completedIds.length),
              elapsedSeconds,
              Date.now()
            );
            setCheckIns(nextCheckIns);
            setReminderBannerOpen(false);
            showNotice(
              `Session saved! ${completedIds.length} exercises (${formatDurationCompact(elapsedSeconds)}) added.`
            );
            if (user) {
              void upsertCloudDailyCheckIn(user.uid, updatedEntry).catch(() => {});
            }
          }}
        />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <NoMoreApp />
    </ErrorBoundary>
  );
}
