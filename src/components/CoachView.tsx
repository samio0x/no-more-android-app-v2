import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Camera,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Clock,
  Dumbbell,
  ExternalLink,
  Flame,
  ImagePlus,
  Loader2,
  Pencil,
  Play,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  formatDurationCompact,
  type WorkoutStreakSummary,
} from '../lib/checkinEngine';
import { buildApiUrl } from '../lib/apiConfig';
import {
  normalizeReminderTime,
  type ReminderSettings,
} from '../lib/reminders';
import {
  INTAKE_STEPS,
  normalizeCoachResponse,
  toggleCoachMission,
  toggleCoachWorkout,
  TRAINING_ARCHETYPE_OPTIONS,
  validateCoachIntake,
  validateIntakeStep,
  validatePhotoPayload,
  WORKOUT_FOCUS_OPTIONS,
  type CoachProfile,
  type CoachState,
  type CoachStreakContext,
  type CoachUserInfo,
  type PhotoRequestType,
  type RawCoachModelPayload,
  type WorkoutFocus,
} from '../lib/coachEngine';

import {
  readAndCompressImage,
  type PhotoAttachment,
} from '../lib/imageUpload';
import { scaleWorkoutsForStreak } from '../lib/workoutScaling';

interface CoachViewProps {
  coachState: CoachState;
  streakContext: CoachStreakContext;
  workoutSummary: WorkoutStreakSummary;
  forceIntakeTick?: number;
  externalUrgeRescueTick?: number;
  externalPhotoCheck?: {
    photo: PhotoAttachment;
    note: string;
    tick: number;
  } | null;
  progressPhotoCount?: number;
  onUpdateCoachState: (next: CoachState) => void;
  onStartGuidedWorkout: (workouts: CoachState['workouts']) => void;
  onToggleLesson: () => void;
  onOpenCheckIn: () => void;
  onSaveUploadedPhoto?: (photo: PhotoAttachment, note?: string) => void;
  onOpenProgressPhotos?: () => void;
  reminders: ReminderSettings;
  onUpdateReminders: (next: ReminderSettings) => void;
  onSendTestNotification: () => void;
}

const AGE_STAGE_PRESETS = [
  '18–22, Student',
  '23–28, Young Professional',
  '29–35, Office / Desk Work',
  '18–25, Athlete / Active',
];

const BODY_STATS_PRESETS = [
  'Beginner, no equipment, want leaner strength & posture',
  'Intermediate bodyweight, stiff neck/shoulders from desk',
  'Slim build, looking to add muscle, height posture & jawline',
  'Higher body fat, starting fat-loss & daily discipline',
];

const SCHEDULE_PRESETS = [
  {
    wakeSleep: 'Wake 7:00 AM, sleep 11:00 PM',
    daily: 'Busy 9am–5pm, free evenings 6pm–9pm',
  },
  {
    wakeSleep: 'Wake 6:30 AM, sleep 10:30 PM',
    daily: 'Morning free 6:45am–7:45am, classes/work daytime',
  },
  {
    wakeSleep: 'Wake 8:00 AM, sleep 12:00 AM',
    daily: 'Flexible daytime, best training window 4pm–7pm',
  },
];

const HABIT_TRIGGER_PRESETS = [
  {
    triggers: 'Late-night phone scrolling & evening stress',
    habits: 'Phone charges next to bed, sitting at desk all day',
  },
  {
    triggers: 'Afternoon boredom & low energy after work/school',
    habits: 'Skipping workouts when tired, inconsistent sleep',
  },
  {
    triggers: 'Social media comparison & lack of structure',
    habits: 'Screen time right after waking up and before bed',
  },
];

const GOAL_PRESETS = [
  'Build strength, fix posture & sharpen jawline in 60 days',
  'Lose fat, improve daily discipline & train consistently',
  'Gain lean muscle at home & hold a 30+ day streak',
];

const EXTRA_PHOTO_TYPES = ['Side Posture', 'Back Alignment', 'Home Equipment', 'Other'] as const;

function photoTypeDisplayName(type: PhotoRequestType): string {
  switch (type) {
    case 'body':
      return 'Body Photo';
    case 'jawline':
      return 'Jawline Photo';
    case 'posture':
      return 'Posture Photo';
    case 'form':
      return 'Exercise Form Photo';
    default:
      return 'Photo';
  }
}

export function CoachView({
  coachState,
  streakContext,
  workoutSummary,
  forceIntakeTick = 0,
  externalUrgeRescueTick = 0,
  externalPhotoCheck = null,
  progressPhotoCount = 0,
  onUpdateCoachState,
  onStartGuidedWorkout,
  onToggleLesson,
  onOpenCheckIn,
  onSaveUploadedPhoto,
  onOpenProgressPhotos,
  reminders,
  onUpdateReminders,
  onSendTestNotification,
}: CoachViewProps) {
  const [formInfo, setFormInfo] = useState<CoachUserInfo>(
    coachState.profile.userInfo
  );
  const [editingInfo, setEditingInfo] = useState(
    !coachState.profile.intakeComplete
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [intakeError, setIntakeError] = useState('');

  const [bodyPhoto, setBodyPhoto] = useState<PhotoAttachment | null>(null);
  const [jawlinePhoto, setJawlinePhoto] = useState<PhotoAttachment | null>(null);
  const [extraPhoto, setExtraPhoto] = useState<PhotoAttachment | null>(null);
  const [extraPhotoType, setExtraPhotoType] = useState<string>(EXTRA_PHOTO_TYPES[0]);

  const [workoutFilter, setWorkoutFilter] = useState<'All' | WorkoutFocus>('All');

  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [photoPreview, setPhotoPreview] = useState<PhotoAttachment | null>(null);
  const [pendingChatPhotoLabel, setPendingChatPhotoLabel] = useState('Photo');

  const bodyInputRef = useRef<HTMLInputElement>(null);
  const jawlineInputRef = useRef<HTMLInputElement>(null);
  const extraInputRef = useRef<HTMLInputElement>(null);
  const chatFileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFormInfo(coachState.profile.userInfo);
    if (!coachState.profile.intakeComplete) {
      setEditingInfo(true);
    }
  }, [coachState.profile.intakeComplete, coachState.profile.userInfo]);

  useEffect(() => {
    if (forceIntakeTick > 0) {
      setStepIndex(0);
      setIntakeError('');
      setEditingInfo(true);
    }
  }, [forceIntakeTick]);

  const lastUrgeTickRef = useRef(0);
  const lastPhotoTickRef = useRef(0);

  useEffect(() => {
    if (
      externalUrgeRescueTick > 0 &&
      externalUrgeRescueTick !== lastUrgeTickRef.current &&
      coachState.profile.intakeComplete
    ) {
      lastUrgeTickRef.current = externalUrgeRescueTick;
      setEditingInfo(false);
      void sendToCoach(
        'Strong urge hit me — I just did breathing reset and need an urgent coach rescue plan.',
        'urge',
        null
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalUrgeRescueTick]);

  useEffect(() => {
    if (
      externalPhotoCheck &&
      externalPhotoCheck.tick !== lastPhotoTickRef.current &&
      coachState.profile.intakeComplete
    ) {
      lastPhotoTickRef.current = externalPhotoCheck.tick;
      setEditingInfo(false);
      const promptText = externalPhotoCheck.note
        ? `Compare this ${externalPhotoCheck.photo.label} (${externalPhotoCheck.note}) with my earlier observations and adjust my routine.`
        : `Review this ${externalPhotoCheck.photo.label} from my progress timeline and update my advice.`;
      void sendToCoach(promptText, 'chat', externalPhotoCheck.photo);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPhotoCheck]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [coachState.messages.length]);

  const requestCoachReply = async ({
    stateSnapshot,
    userText,
    mode,
    attachedPhotos,
    appendUserMessage,
  }: {
    stateSnapshot: CoachState;
    userText: string;
    mode: 'onboarding' | 'chat' | 'urge';
    attachedPhotos: PhotoAttachment[];
    appendUserMessage: boolean;
  }) => {
    setError('');
    setBusy(true);

    const nextMessages = appendUserMessage
      ? [
          ...stateSnapshot.messages,
          {
            id: `user_${Date.now()}`,
            role: 'user' as const,
            text: userText,
            photoDataUrl: attachedPhotos[0]?.dataUrl,
            createdAtMs: Date.now(),
          },
        ]
      : stateSnapshot.messages;

    const workingState: CoachState = {
      ...stateSnapshot,
      messages: nextMessages,
    };
    onUpdateCoachState(workingState);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 36000);

    try {
      const res = await fetch(buildApiUrl('/api/coach/respond'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: userText,
          mode,
          images:
            attachedPhotos.length > 0
              ? attachedPhotos.map((p) => ({
                  label: p.label,
                  base64: p.base64,
                  mimeType: p.mimeType,
                }))
              : undefined,
          history: workingState.messages.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
            hasPhoto: Boolean(m.photoDataUrl),
          })),
          profile: workingState.profile,
          missions: workingState.missions,
          workouts: workingState.workouts,
          lesson: workingState.lesson,
          streakContext,
        }),
      });

      const data = (await res.json()) as RawCoachModelPayload & {
        error?: string;
      };

      if (!res.ok) {
        throw new Error(
          data.error || 'AI Coach is unavailable right now. Please try again.'
        );
      }

      const normalized = normalizeCoachResponse(
        data,
        workingState.profile,
        workingState.missions,
        Date.now(),
        workingState.workouts,
        workingState.lesson
      );

      onUpdateCoachState({
        ...workingState,
        profile: normalized.nextProfile,
        missions: normalized.nextMissions,
        workouts: normalized.nextWorkouts,
        lesson: normalized.nextLesson,
        messages: [...workingState.messages, normalized.message],
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setError('Request timed out. Please try again.');
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to reach AI Coach right now.'
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      setBusy(false);
    }
  };

  const toggleFocusSelection = (focus: WorkoutFocus) => {
    setFormInfo((prev) => {
      const exists = prev.workoutFocuses.includes(focus);
      const next = exists
        ? prev.workoutFocuses.filter((f) => f !== focus)
        : [...prev.workoutFocuses, focus];
      return { ...prev, workoutFocuses: next };
    });
  };

  const handleWizardPhotoSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'body' | 'jawline' | 'extra'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const label =
      target === 'body'
        ? 'Body & Posture Photo'
        : target === 'jawline'
        ? 'Jawline & Profile Photo'
        : extraPhotoType;

    const result = await readAndCompressImage(file, label);
    if (!result.ok) {
      setIntakeError(result.error);
      return;
    }

    setIntakeError('');
    if (target === 'body') setBodyPhoto(result.photo);
    else if (target === 'jawline') setJawlinePhoto(result.photo);
    else setExtraPhoto(result.photo);
  };

  const handleNextStep = () => {
    const currentStep = INTAKE_STEPS[stepIndex];
    const check = validateIntakeStep(currentStep.id, formInfo);
    if (!check.valid) {
      setIntakeError(check.error || 'Please answer this step to continue.');
      return;
    }
    setIntakeError('');
    if (stepIndex < INTAKE_STEPS.length - 1) {
      setStepIndex((i) => i + 1);
    }
  };

  const handleFinishWizard = async () => {
    const validation = validateCoachIntake(formInfo);
    if (!validation.valid) {
      setIntakeError(validation.error || 'Please complete all questions.');
      return;
    }

    const uploadedPhotos = [bodyPhoto, jawlinePhoto, extraPhoto].filter(
      (p): p is PhotoAttachment => Boolean(p)
    );

    setIntakeError('');
    setEditingInfo(false);

    const nextProfile: CoachProfile = {
      ...coachState.profile,
      intakeComplete: true,
      userInfo: validation.cleanInfo,
      goal: validation.cleanInfo.primaryGoal,
    };

    const nextState: CoachState = {
      ...coachState,
      profile: nextProfile,
      missions: [],
      workouts: [],
    };

    onUpdateCoachState(nextState);

    if (onSaveUploadedPhoto) {
      for (const p of uploadedPhotos) {
        onSaveUploadedPhoto(p, 'Starting check-in');
      }
    }

    const photoNotes =
      uploadedPhotos.length > 0
        ? ` I also attached ${uploadedPhotos.map((p) => p.label).join(', ')} for visual review.`
        : ' No photos attached yet — ask me for a body or jawline photo if helpful.';

    await requestCoachReply({
      stateSnapshot: nextState,
      userText: `I completed all onboarding questions.${photoNotes} Create my personalized daily routine, lesson, and guided exercises now.`,
      mode: 'onboarding',
      attachedPhotos: uploadedPhotos,
      appendUserMessage: false,
    });
  };

  const sendToCoach = async (
    text: string,
    mode: 'chat' | 'urge' = 'chat',
    attachedPhoto: PhotoAttachment | null = photoPreview
  ) => {
    if (!coachState.profile.intakeComplete || busy) return;
    const cleanText = text.trim();
    if (!cleanText && !attachedPhoto && mode !== 'urge') return;

    const userMessageText =
      cleanText ||
      (mode === 'urge'
        ? 'Emergency reset — give me an immediate physical exercise & 60-second reset.'
        : `Uploaded ${attachedPhoto?.label ?? 'Photo'} for AI review.`);

    setInput('');
    setPhotoPreview(null);

    if (attachedPhoto && onSaveUploadedPhoto) {
      onSaveUploadedPhoto(attachedPhoto, cleanText || 'AI Coach check-in');
    }

    await requestCoachReply({
      stateSnapshot: coachState,
      userText: userMessageText,
      mode,
      attachedPhotos: attachedPhoto ? [attachedPhoto] : [],
      appendUserMessage: true,
    });
  };

  const handleChatPhotoChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const result = await readAndCompressImage(file, pendingChatPhotoLabel);
    if (!result.ok) {
      setError(result.error);
      return;
    }

    setError('');
    setPhotoPreview(result.photo);
  };

  const openChatPhotoPicker = (label: string) => {
    setPendingChatPhotoLabel(label);
    window.setTimeout(() => {
      chatFileInputRef.current?.click();
    }, 0);
  };

  // Step-by-step one-question-at-a-time onboarding flow
  if (!coachState.profile.intakeComplete || editingInfo) {
    const currentStep = INTAKE_STEPS[stepIndex] ?? INTAKE_STEPS[0];
    const progressPct = Math.round(
      ((stepIndex + 1) / INTAKE_STEPS.length) * 100
    );
    const isLastStep = stepIndex === INTAKE_STEPS.length - 1;

    return (
      <div className="w-full min-h-full flex flex-col justify-between gap-4 pb-2">
        <div className="space-y-4">
          {/* Progress header */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-neutral-300">
              <span className="font-mono tabular-nums font-semibold">
                Question {stepIndex + 1} of {INTAKE_STEPS.length}
              </span>
              {coachState.profile.intakeComplete && (
                <button
                  type="button"
                  onClick={() => setEditingInfo(false)}
                  className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-slate-600 dark:text-neutral-300 hover:bg-slate-200 dark:hover:bg-neutral-800"
                >
                  Back to Routine
                </button>
              )}
            </div>
            <div
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Onboarding progress"
              className="w-full h-2 rounded-full bg-slate-200 dark:bg-neutral-800 overflow-hidden"
            >
              <div
                className="h-full bg-teal-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Active single-question card */}
          <div
            data-testid={`intake-step-${currentStep.id}`}
            className="rounded-2xl bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 p-5 space-y-4"
          >
            <div className="space-y-1.5">
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white leading-snug text-balance">
                {currentStep.title}
              </h1>
              <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                {currentStep.subtitle}
              </p>
            </div>

            {currentStep.id === 'trainingStyle' && (
              <div className="grid grid-cols-1 gap-2.5">
                {TRAINING_ARCHETYPE_OPTIONS.map((arch) => {
                  const selected = formInfo.trainingStyle === arch.id;
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setFormInfo((p) => ({ ...p, trainingStyle: arch.id }))
                      }
                      className={`min-h-[58px] px-4 py-3 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 ${
                        selected
                          ? 'bg-[#084E53] border-teal-400 text-white'
                          : 'border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-slate-900 dark:text-white'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-bold">{arch.id}</p>
                        <p
                          className={`text-xs mt-0.5 ${
                            selected
                              ? 'text-teal-100'
                              : 'text-slate-500 dark:text-neutral-400'
                          }`}
                        >
                          {arch.tagline}
                        </p>
                      </div>
                      {selected ? (
                        <CheckCircle2 className="w-5 h-5 text-teal-200 shrink-0" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-300 dark:text-neutral-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {currentStep.id === 'workoutFocuses' && (
              <div className="space-y-2.5">
                {WORKOUT_FOCUS_OPTIONS.map((focus) => {
                  const selected = formInfo.workoutFocuses.includes(focus);
                  const desc =
                    focus === 'Home Workout'
                      ? 'Strength, conditioning & daily athletic blocks'
                      : focus === 'Height & Posture'
                      ? 'Spine decompression, neck alignment & mobility'
                      : 'Safe jawline toning, mewing posture & face yoga';
                  return (
                    <button
                      key={focus}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleFocusSelection(focus)}
                      className={`w-full min-h-[56px] px-4 py-3 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 ${
                        selected
                          ? 'bg-[#084E53] border-teal-400 text-white'
                          : 'border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-slate-900 dark:text-white'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold">{focus}</p>
                        <p
                          className={`text-xs mt-0.5 ${
                            selected
                              ? 'text-teal-100'
                              : 'text-slate-500 dark:text-neutral-400'
                          }`}
                        >
                          {desc}
                        </p>
                      </div>
                      {selected ? (
                        <CheckCircle2 className="w-5 h-5 text-teal-200 shrink-0" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-300 dark:text-neutral-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {currentStep.id === 'ageOrStage' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {AGE_STAGE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setFormInfo((p) => ({ ...p, ageOrStage: preset }))
                      }
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                        formInfo.ageOrStage === preset
                          ? 'bg-[#084E53] border-teal-400 text-white'
                          : 'border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-slate-700 dark:text-neutral-300'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <label htmlFor="step-age-stage" className="sr-only">
                  Age and occupation
                </label>
                <input
                  id="step-age-stage"
                  type="text"
                  value={formInfo.ageOrStage}
                  onChange={(e) =>
                    setFormInfo((p) => ({ ...p, ageOrStage: e.target.value }))
                  }
                  placeholder="Or type yours: e.g. 21, college student"
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                />
              </div>
            )}

            {currentStep.id === 'bodyStats' && (
              <div className="space-y-3">
                <div className="space-y-2">
                  {BODY_STATS_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setFormInfo((p) => ({
                          ...p,
                          bodyAndFitnessStats: preset,
                        }))
                      }
                      className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl border text-left text-xs font-medium transition-colors ${
                        formInfo.bodyAndFitnessStats === preset
                          ? 'bg-[#084E53] border-teal-400 text-white'
                          : 'border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-slate-700 dark:text-neutral-300'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <label htmlFor="step-body-stats" className="sr-only">
                  Body stats and fitness level
                </label>
                <textarea
                  id="step-body-stats"
                  rows={2}
                  value={formInfo.bodyAndFitnessStats}
                  onChange={(e) =>
                    setFormInfo((p) => ({
                      ...p,
                      bodyAndFitnessStats: e.target.value,
                    }))
                  }
                  placeholder="e.g. 176cm, 72kg, 15 pushups max, rounded shoulders"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                />
              </div>
            )}

            {currentStep.id === 'schedule' && (
              <div className="space-y-3">
                <div className="space-y-2">
                  {SCHEDULE_PRESETS.map((preset) => {
                    const active =
                      formInfo.wakeSleepSchedule === preset.wakeSleep &&
                      formInfo.dailySchedule === preset.daily;
                    return (
                      <button
                        key={preset.wakeSleep}
                        type="button"
                        onClick={() =>
                          setFormInfo((p) => ({
                            ...p,
                            wakeSleepSchedule: preset.wakeSleep,
                            dailySchedule: preset.daily,
                          }))
                        }
                        className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-left text-xs transition-colors ${
                          active
                            ? 'bg-[#084E53] border-teal-400 text-white'
                            : 'border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-slate-700 dark:text-neutral-300'
                        }`}
                      >
                        <p className="font-semibold">{preset.wakeSleep}</p>
                        <p className={active ? 'text-teal-100' : 'text-slate-500 dark:text-neutral-400'}>
                          {preset.daily}
                        </p>
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-2">
                  <label htmlFor="step-wake-sleep" className="block text-xs font-semibold text-slate-700 dark:text-neutral-200">
                    Wake &amp; Sleep Times
                  </label>
                  <input
                    id="step-wake-sleep"
                    type="text"
                    value={formInfo.wakeSleepSchedule}
                    onChange={(e) =>
                      setFormInfo((p) => ({
                        ...p,
                        wakeSleepSchedule: e.target.value,
                      }))
                    }
                    placeholder="e.g. Wake 7:00 AM, sleep 11:30 PM"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                  />
                  <label htmlFor="step-daily-schedule" className="block text-xs font-semibold text-slate-700 dark:text-neutral-200 pt-1">
                    Free Time to Train
                  </label>
                  <input
                    id="step-daily-schedule"
                    type="text"
                    value={formInfo.dailySchedule}
                    onChange={(e) =>
                      setFormInfo((p) => ({
                        ...p,
                        dailySchedule: e.target.value,
                      }))
                    }
                    placeholder="e.g. Work 9am-5pm, free 6pm-9pm"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                  />
                </div>
              </div>
            )}

            {currentStep.id === 'habitsTriggers' && (
              <div className="space-y-3">
                <div className="space-y-2">
                  {HABIT_TRIGGER_PRESETS.map((preset) => {
                    const active =
                      formInfo.biggestTriggers === preset.triggers &&
                      formInfo.currentHabits === preset.habits;
                    return (
                      <button
                        key={preset.triggers}
                        type="button"
                        onClick={() =>
                          setFormInfo((p) => ({
                            ...p,
                            biggestTriggers: preset.triggers,
                            currentHabits: preset.habits,
                          }))
                        }
                        className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-left text-xs transition-colors ${
                          active
                            ? 'bg-[#084E53] border-teal-400 text-white'
                            : 'border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-slate-700 dark:text-neutral-300'
                        }`}
                      >
                        <p className="font-semibold">{preset.triggers}</p>
                        <p className={active ? 'text-teal-100' : 'text-slate-500 dark:text-neutral-400'}>
                          {preset.habits}
                        </p>
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-2">
                  <label htmlFor="step-triggers" className="block text-xs font-semibold text-slate-700 dark:text-neutral-200">
                    Biggest Triggers
                  </label>
                  <input
                    id="step-triggers"
                    type="text"
                    value={formInfo.biggestTriggers}
                    onChange={(e) =>
                      setFormInfo((p) => ({
                        ...p,
                        biggestTriggers: e.target.value,
                      }))
                    }
                    placeholder="e.g. Late night scrolling, stress"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                  />
                  <label htmlFor="step-habits" className="block text-xs font-semibold text-slate-700 dark:text-neutral-200 pt-1">
                    Current Daily Habits
                  </label>
                  <input
                    id="step-habits"
                    type="text"
                    value={formInfo.currentHabits}
                    onChange={(e) =>
                      setFormInfo((p) => ({
                        ...p,
                        currentHabits: e.target.value,
                      }))
                    }
                    placeholder="e.g. Phone next to bed, sitting long hours"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                  />
                </div>
              </div>
            )}

            {currentStep.id === 'primaryGoal' && (
              <div className="space-y-3">
                <div className="space-y-2">
                  {GOAL_PRESETS.map((goal) => (
                    <button
                      key={goal}
                      type="button"
                      onClick={() =>
                        setFormInfo((p) => ({ ...p, primaryGoal: goal }))
                      }
                      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs font-medium transition-colors ${
                        formInfo.primaryGoal === goal
                          ? 'bg-[#084E53] border-teal-400 text-white'
                          : 'border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-slate-700 dark:text-neutral-300'
                      }`}
                    >
                      {goal}
                    </button>
                  ))}
                </div>
                <label htmlFor="step-primary-goal" className="sr-only">
                  Primary goal
                </label>
                <input
                  id="step-primary-goal"
                  type="text"
                  value={formInfo.primaryGoal}
                  onChange={(e) =>
                    setFormInfo((p) => ({ ...p, primaryGoal: e.target.value }))
                  }
                  placeholder="Or write your goal..."
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                />
              </div>
            )}

            {currentStep.id === 'bodyPhoto' && (
              <div className="space-y-3">
                <input
                  ref={bodyInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleWizardPhotoSelect(e, 'body')}
                  className="hidden"
                />
                {bodyPhoto ? (
                  <div className="rounded-xl border border-teal-500/40 bg-slate-50 dark:bg-black p-3 space-y-2.5">
                    <img
                      src={bodyPhoto.dataUrl}
                      alt="Uploaded body preview"
                      className="w-full max-h-56 object-contain rounded-lg bg-black/40"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        Body photo ready for AI analysis
                      </span>
                      <button
                        type="button"
                        onClick={() => setBodyPhoto(null)}
                        className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-rose-500 hover:bg-rose-500/10"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => bodyInputRef.current?.click()}
                    className="w-full min-h-[140px] rounded-xl border-2 border-dashed border-slate-300 dark:border-neutral-700 hover:border-teal-500 bg-slate-50 dark:bg-black flex flex-col items-center justify-center gap-2 p-4 text-center transition-colors"
                  >
                    <Camera className="w-7 h-7 text-teal-500" />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      Upload Body / Posture Photo
                    </span>
                    <span className="text-xs text-slate-500 dark:text-neutral-400">
                      Front or side upper-body check (JPEG, PNG, WebP)
                    </span>
                  </button>
                )}
              </div>
            )}

            {currentStep.id === 'jawlinePhoto' && (
              <div className="space-y-3">
                <input
                  ref={jawlineInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleWizardPhotoSelect(e, 'jawline')}
                  className="hidden"
                />
                {jawlinePhoto ? (
                  <div className="rounded-xl border border-teal-500/40 bg-slate-50 dark:bg-black p-3 space-y-2.5">
                    <img
                      src={jawlinePhoto.dataUrl}
                      alt="Uploaded jawline preview"
                      className="w-full max-h-56 object-contain rounded-lg bg-black/40"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        Jawline photo ready for AI analysis
                      </span>
                      <button
                        type="button"
                        onClick={() => setJawlinePhoto(null)}
                        className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-rose-500 hover:bg-rose-500/10"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => jawlineInputRef.current?.click()}
                    className="w-full min-h-[140px] rounded-xl border-2 border-dashed border-slate-300 dark:border-neutral-700 hover:border-teal-500 bg-slate-50 dark:bg-black flex flex-col items-center justify-center gap-2 p-4 text-center transition-colors"
                  >
                    <Camera className="w-7 h-7 text-teal-500" />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      Upload Jawline / Profile Photo
                    </span>
                    <span className="text-xs text-slate-500 dark:text-neutral-400">
                      Side profile or neutral front face angle
                    </span>
                  </button>
                )}
              </div>
            )}

            {currentStep.id === 'extraPhoto' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {EXTRA_PHOTO_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setExtraPhotoType(t);
                        if (extraPhoto) {
                          setExtraPhoto({ ...extraPhoto, label: t });
                        }
                      }}
                      className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-medium transition-colors ${
                        extraPhotoType === t
                          ? 'bg-[#084E53] border-teal-400 text-white'
                          : 'border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-slate-700 dark:text-neutral-300'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                <input
                  ref={extraInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleWizardPhotoSelect(e, 'extra')}
                  className="hidden"
                />

                {extraPhoto ? (
                  <div className="rounded-xl border border-teal-500/40 bg-slate-50 dark:bg-black p-3 space-y-2.5">
                    <img
                      src={extraPhoto.dataUrl}
                      alt="Uploaded extra check-in preview"
                      className="w-full max-h-52 object-contain rounded-lg bg-black/40"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        {extraPhoto.label} photo attached
                      </span>
                      <button
                        type="button"
                        onClick={() => setExtraPhoto(null)}
                        className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-rose-500 hover:bg-rose-500/10"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => extraInputRef.current?.click()}
                    className="w-full min-h-[124px] rounded-xl border-2 border-dashed border-slate-300 dark:border-neutral-700 hover:border-teal-500 bg-slate-50 dark:bg-black flex flex-col items-center justify-center gap-2 p-4 text-center transition-colors"
                  >
                    <ImagePlus className="w-6 h-6 text-teal-500" />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      Add {extraPhotoType} Photo (Optional)
                    </span>
                    <span className="text-xs text-slate-500 dark:text-neutral-400">
                      Posture, back alignment, or equipment setup (JPEG, PNG, WebP)
                    </span>
                  </button>
                )}

                {(bodyPhoto || jawlinePhoto || extraPhoto) && (
                  <p className="text-xs text-slate-600 dark:text-neutral-300">
                    Attached for AI:{' '}
                    {[bodyPhoto, jawlinePhoto, extraPhoto]
                      .filter((p): p is PhotoAttachment => Boolean(p))
                      .map((p) => p.label)
                      .join(' · ')}
                  </p>
                )}
              </div>
            )}

            {intakeError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-300"
              >
                {intakeError}
              </p>
            )}
          </div>
        </div>

        {/* Navigation controls in natural thumb zone */}
        <div className="flex items-center gap-2.5 pt-2">
          {stepIndex > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setIntakeError('');
                setStepIndex((i) => Math.max(0, i - 1));
              }}
              className="min-h-[48px] px-4 py-3 rounded-xl border border-slate-300 dark:border-neutral-700 bg-white dark:bg-[#1E1F21] text-slate-700 dark:text-neutral-200 text-sm font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          )}

          {isLastStep ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleFinishWizard()}
              className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-[#084E53] hover:bg-[#0B666C] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Building Your Routine...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Create My Routine
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNextStep}
              className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-[#084E53] hover:bg-[#0B666C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {currentStep.isPhotoStep &&
              ((currentStep.id === 'bodyPhoto' && !bodyPhoto) ||
                (currentStep.id === 'jawlinePhoto' && !jawlinePhoto))
                ? 'Skip Photo for Now'
                : 'Continue'}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  const completedMissions = coachState.missions.filter((m) => m.completed).length;
  const { tier: difficultyTier, workouts: scaledWorkouts } = scaleWorkoutsForStreak(
    coachState.workouts,
    workoutSummary.activeStreakDays,
    workoutSummary.workoutStreakDays
  );
  const filteredWorkouts =
    workoutFilter === 'All'
      ? scaledWorkouts
      : scaledWorkouts.filter((w) => w.focus === workoutFilter);
  const completedWorkouts = scaledWorkouts.filter((w) => w.completed).length;

  return (
    <div className="space-y-4 pb-2">
      {/* Streak Counter + XP + Time Trained Card */}
      <section
        aria-label="Streak Counter"
        data-testid="streak-counter-card"
        className="rounded-2xl bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 px-4 py-3.5 flex items-center justify-between gap-3"
      >
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-emerald-500 shrink-0" />
            <span className="font-display text-lg font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              {workoutSummary.activeStreakDays}{' '}
              {workoutSummary.activeStreakDays === 1 ? 'Day' : 'Days'} Streak
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-neutral-300 font-mono tabular-nums whitespace-nowrap">
            <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              Lv.{workoutSummary.level} · {workoutSummary.totalXp} XP
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-teal-500 shrink-0" />
              {formatDurationCompact(workoutSummary.workoutSecondsToday)} today
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenCheckIn}
          className="min-h-[42px] px-3 py-2 rounded-xl bg-[#084E53] hover:bg-[#0B666C] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <ClipboardCheck className="w-3.5 h-3.5" />
          {workoutSummary.checkedInToday ? 'Checked In' : 'Check-In'}
        </button>
      </section>

      {/* Personalized Daily Lesson + Guided Exercise Routine */}
      <aside className="space-y-4">
        {coachState.lesson && (
          <div
            data-testid="daily-lesson-card"
            className="rounded-2xl bg-white dark:bg-[#252628] border border-slate-200 dark:border-neutral-800 p-4 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  Today&apos;s Lesson · {coachState.lesson.archetype}
                </p>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5 leading-snug">
                  {coachState.lesson.title}
                </h2>
              </div>
              <span className="font-mono tabular-nums text-[11px] font-bold text-amber-600 dark:text-amber-300 shrink-0">
                +{coachState.lesson.xpReward} XP
              </span>
            </div>

            <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
              {coachState.lesson.summary}
            </p>

            <div className="rounded-xl bg-slate-50 dark:bg-[#1A1B1D] border border-slate-200 dark:border-neutral-800 px-3 py-2 text-xs text-slate-700 dark:text-neutral-200">
              <span className="font-semibold text-teal-600 dark:text-teal-400">
                Action:{' '}
              </span>
              {coachState.lesson.actionStep}
            </div>

            <button
              type="button"
              onClick={onToggleLesson}
              aria-pressed={coachState.lesson.completed}
              className={`w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                coachState.lesson.completed
                  ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-[#084E53] hover:bg-[#0B666C] text-white'
              }`}
            >
              {coachState.lesson.completed ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Lesson Completed (+{coachState.lesson.xpReward} XP)
                </>
              ) : (
                <>
                  <Circle className="w-4 h-4" />
                  Complete Lesson (+{coachState.lesson.xpReward} XP)
                </>
              )}
            </button>
          </div>
        )}

        {/* Everyday Guided Exercise Routine Card */}
        <div className="rounded-2xl bg-white dark:bg-[#252628] border border-slate-200 dark:border-neutral-800 p-4 space-y-3.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h1 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 whitespace-nowrap min-w-0">
                <Dumbbell className="w-4 h-4 text-teal-500 shrink-0" />
                Today&apos;s Exercises
              </h1>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-mono tabular-nums text-xs font-semibold text-slate-500 dark:text-neutral-300 mr-0.5">
                  {completedWorkouts}/{scaledWorkouts.length}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void requestCoachReply({
                      stateSnapshot: coachState,
                      userText:
                        'Refresh my everyday exercise routine based on all my info, photos, progress, and check-ins.',
                      mode: 'onboarding',
                      attachedPhotos: [],
                      appendUserMessage: false,
                    })
                  }
                  aria-label="Refresh daily exercises"
                  title="Refresh daily exercises"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 disabled:opacity-50 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStepIndex(0);
                    setEditingInfo(true);
                  }}
                  aria-label="Edit my info"
                  className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Pencil className="w-3 h-3 shrink-0" />
                  Edit Info
                </button>
              </div>
            </div>

            <p
              data-testid="workout-difficulty-label"
              className="text-xs font-medium text-teal-600 dark:text-teal-400"
            >
              {coachState.profile.userInfo.trainingStyle} · {difficultyTier.name} Tier ({difficultyTier.intensityLabel})
            </p>
          </div>

          {coachState.workouts.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {(['All', ...WORKOUT_FOCUS_OPTIONS] as const).map((tab) => {
                const active = workoutFilter === tab;
                const shortLabel =
                  tab === 'Height & Posture'
                    ? 'Height'
                    : tab === 'Jawline & Face Yoga'
                    ? 'Jawline'
                    : tab === 'Home Workout'
                    ? 'Home'
                    : 'All';
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setWorkoutFilter(tab)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#084E53] text-white'
                        : 'bg-slate-100 dark:bg-[#1A1B1D] text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>
          )}

          {filteredWorkouts.length > 0 ? (
            <>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
                {filteredWorkouts.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() =>
                      onUpdateCoachState({
                        ...coachState,
                        workouts: toggleCoachWorkout(coachState.workouts, w.id),
                      })
                    }
                    aria-pressed={w.completed}
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#1A1B1D] border border-slate-200 dark:border-neutral-800 hover:border-teal-500/50 flex items-start gap-3 text-left transition-colors"
                  >
                    {w.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-400 dark:text-neutral-500 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p
                        className={`text-sm font-medium leading-snug ${
                          w.completed
                            ? 'line-through text-slate-400 dark:text-neutral-500'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {w.title}
                      </p>
                      <p className="text-[11px] text-teal-600 dark:text-teal-400 font-mono tabular-nums">
                        {w.focus} · {w.repsLabel} ({w.durationSeconds}s / {w.restSeconds}s rest)
                      </p>
                      <p className="text-xs text-slate-500 dark:text-neutral-400 leading-snug">
                        {w.cue}
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onStartGuidedWorkout(filteredWorkouts)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#084E53] hover:bg-[#0B666C] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Guided Workout ({filteredWorkouts.length})
              </button>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-neutral-700 p-4 text-center space-y-2.5">
              <p className="text-xs text-slate-600 dark:text-neutral-300">
                {busy
                  ? 'Analyzing your answers & photos to build your routine...'
                  : coachState.workouts.length === 0
                  ? 'Tap below to build your personalized daily workouts.'
                  : 'No workouts in this filter.'}
              </p>
              {!busy && coachState.workouts.length === 0 && (
                <button
                  type="button"
                  onClick={() =>
                    void requestCoachReply({
                      stateSnapshot: coachState,
                      userText:
                        'Build my personalized daily routine and exercising workouts from my profile info.',
                      mode: 'onboarding',
                      attachedPhotos: [],
                      appendUserMessage: false,
                    })
                  }
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#084E53] hover:bg-[#0B666C] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Generate My Routine
                </button>
              )}
            </div>
          )}

          {/* Daily Exercise Notification Control */}
          <div
            data-testid="exercise-reminder-bar"
            className="pt-2 border-t border-slate-200 dark:border-neutral-800 flex items-center justify-between gap-2"
          >
            <button
              type="button"
              onClick={() =>
                onUpdateReminders({
                  ...reminders,
                  enabled: !reminders.enabled,
                })
              }
              aria-pressed={reminders.enabled}
              className="min-h-[36px] flex items-center gap-2 text-left min-w-0 flex-1"
            >
              <Bell
                className={`w-4 h-4 shrink-0 ${
                  reminders.enabled
                    ? 'text-emerald-500'
                    : 'text-slate-400 dark:text-neutral-500'
                }`}
              />
              <span className="text-xs font-medium text-slate-700 dark:text-neutral-200 whitespace-nowrap">
                {reminders.enabled ? 'Alerts On' : 'Exercise Alerts'}
              </span>
            </button>

            <label htmlFor="exercise-reminder-time" className="sr-only">
              Daily exercise reminder time
            </label>
            <input
              id="exercise-reminder-time"
              type="time"
              value={reminders.timeHHMM}
              onChange={(e) =>
                onUpdateReminders({
                  ...reminders,
                  timeHHMM: normalizeReminderTime(e.target.value),
                })
              }
              className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-[#1A1B1D] border border-slate-200 dark:border-neutral-700 font-mono text-[11px] text-slate-800 dark:text-white shrink-0"
            />

            <button
              type="button"
              onClick={onSendTestNotification}
              aria-label="Send test exercise notification"
              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-neutral-700 text-[11px] font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 shrink-0"
            >
              Test
            </button>
          </div>
        </div>

        {/* Daily Discipline */}
        <div className="rounded-2xl bg-white dark:bg-[#252628] border border-slate-200 dark:border-neutral-800 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Daily Habits
            </h2>
            <span className="font-mono tabular-nums text-xs font-semibold text-slate-500 dark:text-neutral-300">
              {completedMissions}/{coachState.missions.length}
            </span>
          </div>

          {coachState.missions.length > 0 && (
            <div className="space-y-2">
              {coachState.missions.map((mission) => (
                <button
                  key={mission.id}
                  type="button"
                  onClick={() =>
                    onUpdateCoachState({
                      ...coachState,
                      missions: toggleCoachMission(
                        coachState.missions,
                        mission.id
                      ),
                    })
                  }
                  aria-pressed={mission.completed}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#1A1B1D] border border-slate-200 dark:border-neutral-800 hover:border-teal-500/50 flex items-start gap-3 text-left transition-colors"
                >
                  {mission.completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-400 dark:text-neutral-500 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-medium leading-snug ${
                        mission.completed
                          ? 'line-through text-slate-400 dark:text-neutral-500'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {mission.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
                      {mission.category}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void sendToCoach(
                'Strong urge or low energy right now — give me an immediate physical exercise & 60-second reset.',
                'urge'
              )
            }
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <ShieldAlert className="w-4 h-4" />
            Quick 60s Reset Drill
          </button>
        </div>
      </aside>

      {/* Interactive AI Coach Chat */}
      <section
        aria-label="AI Coach Conversation"
        className="rounded-2xl bg-white dark:bg-[#1B1C1E] border border-slate-200 dark:border-neutral-800 flex flex-col min-h-[380px] max-h-[480px]"
      >
        <div className="px-4 py-3 border-b border-slate-200 dark:border-neutral-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#084E53]/15 border border-teal-500/30 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-teal-500" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                No More AI Coach
              </h2>
              <p className="text-xs text-slate-500 dark:text-neutral-400 truncate">
                Ask anything · Share body, jawline, or posture photos
              </p>
            </div>
          </div>

          {onOpenProgressPhotos && (
            <button
              type="button"
              onClick={onOpenProgressPhotos}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-neutral-700 text-[11px] font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1 shrink-0 transition-colors"
            >
              <Camera className="w-3.5 h-3.5 text-teal-500" />
              Photos{progressPhotoCount > 0 ? ` (${progressPhotoCount})` : ''}
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {coachState.messages.map((msg, idx) => {
            const isCoach = msg.role === 'coach';
            const isLatest = idx === coachState.messages.length - 1;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  isCoach ? 'items-start' : 'items-end'
                } space-y-2`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                    isCoach
                      ? 'bg-slate-100 dark:bg-[#2A2B2D] text-slate-900 dark:text-white'
                      : 'bg-[#084E53] text-white'
                  }`}
                >
                  {msg.photoDataUrl && (
                    <img
                      src={msg.photoDataUrl}
                      alt="Uploaded check-in photo"
                      className="rounded-xl max-h-44 object-cover border border-white/15"
                    />
                  )}
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                  {isCoach && msg.sources && msg.sources.length > 0 && (
                    <div className="pt-1.5 border-t border-slate-200/70 dark:border-neutral-700/60 flex flex-wrap gap-1.5">
                      {msg.sources.map((src) => (
                        <a
                          key={src.uri}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/80 dark:bg-black/40 border border-slate-200 dark:border-neutral-700 text-[11px] font-medium text-teal-700 dark:text-teal-300 hover:underline max-w-full"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[160px]">{src.title}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                {/* Inline AI Photo Request Card */}
                {isCoach && msg.requestedPhoto?.needed && isLatest && (
                  <div className="max-w-[92%] rounded-xl border border-teal-500/40 bg-teal-500/10 p-3 space-y-2">
                    <p className="text-xs font-medium text-slate-800 dark:text-teal-100">
                      {msg.requestedPhoto.prompt}
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        openChatPhotoPicker(
                          photoTypeDisplayName(msg.requestedPhoto!.photoType)
                        )
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#084E53] hover:bg-[#0B666C] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Upload {photoTypeDisplayName(msg.requestedPhoto.photoType)}
                    </button>
                  </div>
                )}

                {isCoach && msg.question && isLatest && (
                  <div className="max-w-[92%] space-y-2 pt-1">
                    <p className="text-xs font-medium text-slate-600 dark:text-neutral-300">
                      {msg.question.prompt}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {msg.question.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          disabled={busy}
                          onClick={() => void sendToCoach(opt, 'chat')}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-teal-500/40 bg-teal-500/10 hover:bg-teal-500/20 disabled:opacity-50 text-xs font-medium text-teal-700 dark:text-teal-200 text-left transition-colors"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {busy && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-neutral-400">
              <Loader2 className="w-4 h-4 animate-spin text-teal-500" />
              <span>Coach is thinking...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {error && (
          <div
            role="alert"
            className="mx-4 mb-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-300 flex items-center justify-between gap-2"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              aria-label="Dismiss coach error"
              className="text-rose-500 hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {photoPreview && (
          <div className="mx-4 mb-2 flex items-center gap-3 rounded-xl bg-slate-100 dark:bg-[#252628] p-2">
            <img
              src={photoPreview.dataUrl}
              alt="Selected check-in preview"
              className="w-12 h-12 rounded-lg object-cover"
            />
            <span className="text-xs text-slate-600 dark:text-neutral-300 flex-1 truncate">
              {photoPreview.label} ready to send
            </span>
            <button
              type="button"
              onClick={() => setPhotoPreview(null)}
              aria-label="Remove attached photo"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-neutral-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendToCoach(input, 'chat');
          }}
          className="p-3 border-t border-slate-200 dark:border-neutral-800 flex items-center gap-2"
        >
          <input
            ref={chatFileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleChatPhotoChange(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => openChatPhotoPicker('Body / Jawline Photo')}
            disabled={busy}
            aria-label="Attach photo for AI Coach"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800 shrink-0 transition-colors"
          >
            <Camera className="w-4 h-4" />
          </button>

          <label htmlFor="coach-message-input" className="sr-only">
            Message AI Coach
          </label>
          <input
            id="coach-message-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything or upload body/jawline photo..."
            className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          />

          <button
            type="submit"
            disabled={busy || (!input.trim() && !photoPreview)}
            aria-label="Send message to AI Coach"
            className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl bg-[#084E53] hover:bg-[#0B666C] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center shrink-0 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </section>
    </div>
  );
}
