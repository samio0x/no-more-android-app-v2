import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  CHECKIN_MOODS,
  MAX_CHECKIN_NOTE_LENGTH,
  type CheckInMood,
  type DailyCheckIn,
} from '../lib/checkinEngine';

interface DailyCheckInModalProps {
  open: boolean;
  todayEntry?: DailyCheckIn;
  onClose: () => void;
  onSaveCheckIn: (input: {
    urgeLevel: number;
    mood: CheckInMood;
    note: string;
  }) => void;
}

export function DailyCheckInModal({
  open,
  todayEntry,
  onClose,
  onSaveCheckIn,
}: DailyCheckInModalProps) {
  const [urgeLevel, setUrgeLevel] = useState<number>(todayEntry?.urgeLevel ?? 1);
  const [mood, setMood] = useState<CheckInMood>(todayEntry?.mood ?? 'Locked In');
  const [note, setNote] = useState<string>(todayEntry?.note ?? '');

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setUrgeLevel(todayEntry?.urgeLevel ?? 1);
    setMood(todayEntry?.mood ?? 'Locked In');
    setNote(todayEntry?.note ?? '');
  }, [open, todayEntry]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-checkin-title"
      className="absolute inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSaveCheckIn({ urgeLevel, mood, note });
          onClose();
        }}
        className="w-full rounded-t-3xl bg-white dark:bg-[#1E1F21] text-slate-900 dark:text-white border-t border-slate-200 dark:border-neutral-700 p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2
              id="daily-checkin-title"
              className="font-display text-lg font-bold"
            >
              Daily Check-In
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              Your AI Coach adapts routines from your mood &amp; urge level.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close check-in sheet"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-neutral-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-slate-700 dark:text-neutral-200">
            Urge Level Today (1 = None, 5 = Intense)
          </span>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setUrgeLevel(lvl)}
                aria-pressed={urgeLevel === lvl}
                className={`min-h-[42px] rounded-xl font-mono tabular-nums text-sm font-bold border transition-colors ${
                  urgeLevel === lvl
                    ? lvl >= 4
                      ? 'bg-rose-600 border-rose-400 text-white'
                      : 'bg-[#084E53] border-teal-400 text-white'
                    : 'bg-slate-50 dark:bg-black border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-300'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-slate-700 dark:text-neutral-200">
            Current Mood
          </span>
          <div className="flex flex-wrap gap-1.5">
            {CHECKIN_MOODS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMood(m)}
                aria-pressed={mood === m}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                  mood === m
                    ? 'bg-[#084E53] border-teal-400 text-white'
                    : 'bg-slate-50 dark:bg-black border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-300'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="checkin-note-input"
            className="block text-xs font-semibold text-slate-700 dark:text-neutral-200"
          >
            Quick Note (optional)
          </label>
          <textarea
            id="checkin-note-input"
            rows={2}
            maxLength={MAX_CHECKIN_NOTE_LENGTH}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Energy felt great after morning pushups and posture stretches."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          />
        </div>

        <button
          type="submit"
          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#084E53] hover:bg-[#0B666C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
        >
          <Check className="w-4 h-4" />
          Save Today&apos;s Check-In
        </button>
      </form>
    </div>
  );
}
