import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CoachWorkoutItem } from '../lib/coachEngine';
import { playWorkoutCue } from '../lib/workoutAudio';
import { ExercisePoseIllustration } from './ExercisePoseIllustration';

interface WorkoutPlayerModalProps {
  open: boolean;
  workouts: CoachWorkoutItem[];
  onClose: () => void;
  onCompleteSession: (completedIds: string[], elapsedSeconds: number) => void;
}

export function WorkoutPlayerModal({
  open,
  workouts,
  onClose,
  onCompleteSession,
}: WorkoutPlayerModalProps) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<'work' | 'rest' | 'done'>('work');
  const [secondsLeft, setSecondsLeft] = useState(40);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [paused, setPaused] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [completedIds, setCompletedIds] = useState<string[]>([]);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || workouts.length === 0) return;
    setIndex(0);
    setPhase('work');
    setSecondsLeft(workouts[0].durationSeconds);
    setElapsedSeconds(0);
    setPaused(false);
    setCompletedIds([]);
    playWorkoutCue('work', soundEnabled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, workouts]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const current = workouts[index];
  const nextItem = workouts[index + 1];

  useEffect(() => {
    if (!open || paused || phase === 'done' || !current) return;

    const timer = window.setInterval(() => {
      setElapsedSeconds((t) => t + 1);
      setSecondsLeft((prev) => {
        if (prev > 1) {
          if (prev <= 4) {
            playWorkoutCue('tick', soundEnabled);
          }
          return prev - 1;
        }

        if (phase === 'work') {
          setCompletedIds((ids) =>
            ids.includes(current.id) ? ids : [...ids, current.id]
          );
          if (index >= workouts.length - 1) {
            setPhase('done');
            playWorkoutCue('complete', soundEnabled);
            return 0;
          }
          setPhase('rest');
          playWorkoutCue('rest', soundEnabled);
          return current.restSeconds;
        }

        const nextIdx = index + 1;
        if (nextIdx >= workouts.length) {
          setPhase('done');
          playWorkoutCue('complete', soundEnabled);
          return 0;
        }
        setIndex(nextIdx);
        setPhase('work');
        playWorkoutCue('work', soundEnabled);
        return workouts[nextIdx].durationSeconds;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [open, paused, phase, current, index, workouts, soundEnabled]);

  if (!open || workouts.length === 0) return null;

  const totalDuration =
    phase === 'work'
      ? current?.durationSeconds || 40
      : current?.restSeconds || 15;
  const pct =
    phase === 'done'
      ? 100
      : Math.max(
          0,
          Math.min(100, ((totalDuration - secondsLeft) / totalDuration) * 100)
        );

  const handleAdvance = () => {
    if (!current) return;
    if (phase === 'work') {
      setCompletedIds((ids) =>
        ids.includes(current.id) ? ids : [...ids, current.id]
      );
      if (index >= workouts.length - 1) {
        setPhase('done');
        setSecondsLeft(0);
        playWorkoutCue('complete', soundEnabled);
        return;
      }
      setPhase('rest');
      setSecondsLeft(current.restSeconds);
      playWorkoutCue('rest', soundEnabled);
    } else if (phase === 'rest') {
      const nextIdx = index + 1;
      if (nextIdx >= workouts.length) {
        setPhase('done');
        setSecondsLeft(0);
        playWorkoutCue('complete', soundEnabled);
        return;
      }
      setIndex(nextIdx);
      setPhase('work');
      setSecondsLeft(workouts[nextIdx].durationSeconds);
      playWorkoutCue('work', soundEnabled);
    }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const elapsedMm = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
  const elapsedSs = String(elapsedSeconds % 60).padStart(2, '0');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="workout-player-title"
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3.5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full rounded-3xl bg-white dark:bg-[#1E1F21] text-slate-900 dark:text-white border border-slate-200 dark:border-neutral-700/60 p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-teal-600 dark:text-teal-400 truncate">
              {phase === 'done'
                ? 'Routine Complete'
                : `${current.focus} · Exercise ${index + 1} of ${workouts.length} · ${elapsedMm}:${elapsedSs}`}
            </p>
            <h2
              id="workout-player-title"
              className="font-display text-xl font-bold mt-0.5 truncate"
            >
              {phase === 'done'
                ? 'Workout Finished'
                : phase === 'rest'
                ? 'Rest & Breathe'
                : current.title}
            </h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label={
                soundEnabled ? 'Mute interval audio' : 'Enable interval audio'
              }
              aria-pressed={soundEnabled}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-teal-500" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close workout player"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {phase === 'done' ? (
          <div className="py-5 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-1.5">
              <p className="text-base font-semibold">
                Completed {completedIds.length} exercises
              </p>
              <p
                data-testid="workout-session-duration"
                className="text-sm font-mono tabular-nums font-bold text-teal-600 dark:text-teal-400"
              >
                Time Trained: {elapsedMm}:{elapsedSs}
              </p>
              <p className="text-xs text-slate-500 dark:text-neutral-400">
                Your training time, XP, and workout streak have been updated.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onCompleteSession(completedIds, Math.max(1, elapsedSeconds));
                onClose();
              }}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#084E53] hover:bg-[#0B666C] text-white text-sm font-semibold"
            >
              Save &amp; Finish
            </button>
          </div>
        ) : (
          <>
            <ExercisePoseIllustration
              title={current.title}
              focus={current.focus}
              isRest={phase === 'rest'}
            />

            {/* Countdown & Progress */}
            <div className="rounded-2xl bg-slate-100 dark:bg-[#141517] p-4 text-center space-y-2.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-neutral-300">
                <Timer className="w-4 h-4 text-teal-500" />
                <span>
                  {phase === 'work' ? current.repsLabel : `Next: ${nextItem?.title}`}
                </span>
              </div>

              <p
                data-testid="workout-timer-readout"
                className={`font-mono tabular-nums text-5xl font-bold ${
                  phase === 'rest'
                    ? 'text-amber-500'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {mm}:{ss}
              </p>

              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-neutral-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    phase === 'rest' ? 'bg-amber-500' : 'bg-[#4ADE80]'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed pt-0.5">
                {phase === 'rest'
                  ? `Shake it out and inhale through your nose. Get ready for ${nextItem?.title}.`
                  : current.cue}
              </p>
            </div>

            {/* Player Controls */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() =>
                  setSecondsLeft(
                    phase === 'work'
                      ? current.durationSeconds
                      : current.restSeconds
                  )
                }
                aria-label="Restart current interval"
                className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-neutral-700 hover:bg-slate-100 dark:hover:bg-neutral-800 text-xs font-medium inline-flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>

              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                {paused ? (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause className="w-4 h-4" />
                    Pause
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleAdvance}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-[#084E53] hover:bg-[#0B666C] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <FastForward className="w-4 h-4" />
                {phase === 'rest' ? 'Skip Rest' : 'Done'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
