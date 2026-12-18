import { useEffect, useRef } from 'react';
import {
  BarChart3,
  Bell,
  Camera,
  ClipboardCheck,
  Cloud,
  Flame,
  LogIn,
  LogOut,
  Moon,
  Pencil,
  ShieldAlert,
  Sparkles,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  formatDurationCompact,
  type WorkoutStreakSummary,
} from '../lib/checkinEngine';
import {
  normalizeReminderTime,
  type ReminderSettings,
} from '../lib/reminders';
import { PWAInstallButton } from './PWAInstallButton';

interface BadgeDrawerProps {
  open: boolean;
  activeView: 'coach' | 'analytics' | 'photos';
  progressPhotoCount: number;
  workoutSummary: WorkoutStreakSummary;
  user: User | null;
  authBusy: boolean;
  theme: 'dark' | 'light';
  reminders: ReminderSettings;
  onClose: () => void;
  onSelectView: (view: 'coach' | 'analytics' | 'photos') => void;
  onOpenCheckIn: () => void;
  onOpenSos: () => void;
  onRetakeQuestions: () => void;
  onToggleTheme: () => void;
  onUpdateReminders: (next: ReminderSettings) => void;
  onSendTestNotification: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function BadgeDrawer({
  open,
  activeView,
  progressPhotoCount,
  workoutSummary,
  user,
  authBusy,
  theme,
  reminders,
  onClose,
  onSelectView,
  onOpenCheckIn,
  onOpenSos,
  onRetakeQuestions,
  onToggleTheme,
  onUpdateReminders,
  onSendTestNotification,
  onSignIn,
  onSignOut,
}: BadgeDrawerProps) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  const handleToggleReminder = () => {
    onUpdateReminders({
      ...reminders,
      enabled: !reminders.enabled,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-menu-drawer-title"
      className="absolute inset-0 z-50 flex bg-black/70 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="w-[292px] max-w-[84%] h-full rounded-r-2xl bg-white dark:bg-[#252628] text-slate-900 dark:text-white flex flex-col border-r border-slate-200 dark:border-neutral-700/60 shadow-2xl">
        <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-slate-200 dark:border-neutral-700/60">
          <h2
            id="app-menu-drawer-title"
            className="font-display text-lg font-bold tracking-tight"
          >
            No More
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-700/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* Streak Counter Overview */}
          <div className="rounded-xl bg-slate-100 dark:bg-[#1B1C1E] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <Flame className="w-4 h-4 text-emerald-500" />
                {workoutSummary.activeStreakDays} Day Streak
              </span>
              <span className="font-mono tabular-nums text-xs font-semibold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" />
                Lv.{workoutSummary.level}
              </span>
            </div>
            <div className="text-xs text-slate-600 dark:text-neutral-300 space-y-1 font-mono tabular-nums">
              <p>Workout Streak: {workoutSummary.workoutStreakDays} days</p>
              <p>Total XP: {workoutSummary.totalXp} XP</p>
              <p>
                Time Trained:{' '}
                {formatDurationCompact(workoutSummary.totalWorkoutSeconds)}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                onSelectView('coach');
                onClose();
              }}
              aria-current={activeView === 'coach' ? 'page' : undefined}
              className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-colors ${
                activeView === 'coach'
                  ? 'bg-[#084E53]/15 dark:bg-[#084E53]/40 border border-teal-500/40 text-teal-800 dark:text-teal-200'
                  : 'bg-slate-100 dark:bg-[#1B1C1E] hover:bg-slate-200 dark:hover:bg-neutral-700 text-slate-900 dark:text-white'
              }`}
            >
              <Sparkles className="w-4 h-4 text-teal-500" />
              AI Coach
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectView('analytics');
                onClose();
              }}
              aria-current={activeView === 'analytics' ? 'page' : undefined}
              className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-colors ${
                activeView === 'analytics'
                  ? 'bg-[#084E53]/15 dark:bg-[#084E53]/40 border border-teal-500/40 text-teal-800 dark:text-teal-200'
                  : 'bg-slate-100 dark:bg-[#1B1C1E] hover:bg-slate-200 dark:hover:bg-neutral-700 text-slate-900 dark:text-white'
              }`}
            >
              <BarChart3 className="w-4 h-4 text-teal-500" />
              Analytics
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectView('photos');
                onClose();
              }}
              aria-current={activeView === 'photos' ? 'page' : undefined}
              className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                activeView === 'photos'
                  ? 'bg-[#084E53]/15 dark:bg-[#084E53]/40 border border-teal-500/40 text-teal-800 dark:text-teal-200'
                  : 'bg-slate-100 dark:bg-[#1B1C1E] hover:bg-slate-200 dark:hover:bg-neutral-700 text-slate-900 dark:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Camera className="w-4 h-4 text-teal-500" />
                Progress Photos
              </span>
              {progressPhotoCount > 0 && (
                <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-neutral-300">
                  {progressPhotoCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCheckIn();
              }}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#084E53] hover:bg-[#0B666C] text-white text-xs font-semibold flex items-center gap-2.5 transition-colors"
            >
              <ClipboardCheck className="w-4 h-4" />
              {workoutSummary.checkedInToday
                ? 'Update Today’s Check-In'
                : 'Log Today’s Check-In'}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSos();
              }}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2.5 transition-colors"
            >
              <ShieldAlert className="w-4 h-4 text-rose-500" />
              Urge SOS Reset
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onRetakeQuestions();
              }}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#1B1C1E] hover:bg-slate-200 dark:hover:bg-neutral-700 text-xs font-medium flex items-center gap-2.5 transition-colors"
            >
              <Pencil className="w-4 h-4 text-teal-500" />
              Edit AI Answers &amp; Photos
            </button>
          </div>
        </div>

        <div className="p-3.5 border-t border-slate-200 dark:border-neutral-700/60 space-y-2">
          <PWAInstallButton />

          {/* Daily Exercise Notification Setting */}
          <div className="rounded-xl bg-slate-100 dark:bg-[#1B1C1E] px-3 py-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleToggleReminder}
              aria-pressed={reminders.enabled}
              className="flex items-center gap-2 text-left min-h-[34px] flex-1 min-w-0"
            >
              <Bell
                className={`w-4 h-4 shrink-0 ${
                  reminders.enabled
                    ? 'text-emerald-500'
                    : 'text-slate-400 dark:text-neutral-500'
                }`}
              />
              <span className="text-xs font-medium whitespace-nowrap">
                {reminders.enabled ? 'Alerts On' : 'Alerts Off'}
              </span>
            </button>

            <label htmlFor="daily-reminder-time" className="sr-only">
              Daily exercise reminder time
            </label>
            <input
              id="daily-reminder-time"
              type="time"
              value={reminders.timeHHMM}
              onChange={(e) =>
                onUpdateReminders({
                  ...reminders,
                  timeHHMM: normalizeReminderTime(e.target.value),
                })
              }
              className="px-2 py-1 rounded-lg bg-white dark:bg-black border border-slate-200 dark:border-neutral-700 font-mono text-[11px] text-slate-800 dark:text-white shrink-0"
            />

            <button
              type="button"
              onClick={onSendTestNotification}
              aria-label="Test exercise notification"
              className="min-h-[28px] px-2 py-1 rounded-lg border border-slate-300 dark:border-neutral-700 text-[11px] font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-neutral-800 shrink-0"
            >
              Test
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1B1C1E] hover:bg-slate-200 dark:hover:bg-neutral-700 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  Light
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-700" />
                  Dark
                </>
              )}
            </button>

            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                disabled={authBusy}
                className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1B1C1E] hover:bg-slate-200 dark:hover:bg-neutral-700 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={authBusy}
                className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1B1C1E] hover:bg-slate-200 dark:hover:bg-neutral-700 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                {authBusy ? (
                  <Cloud className="w-3.5 h-3.5 text-teal-400" />
                ) : (
                  <LogIn className="w-3.5 h-3.5 text-teal-400" />
                )}
                Sync
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
