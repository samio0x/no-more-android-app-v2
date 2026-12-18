import { Check, Lock } from 'lucide-react';
import { RANK_MILESTONES } from '../lib/ranks';
import { isMilestoneUnlocked } from '../lib/streakEngine';
import { BadgeAvatar } from './BadgeAvatar';

interface MilestonesViewProps {
  currentHours: number;
  bestStreakHours: number;
  currentRankId: string;
}

export function MilestonesView({
  currentHours,
  bestStreakHours,
  currentRankId,
}: MilestonesViewProps) {
  const unlockedCount = RANK_MILESTONES.filter((m) =>
    isMilestoneUnlocked(m, currentHours, bestStreakHours)
  ).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-slate-200 dark:border-neutral-800">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            All Badges
          </h1>
          <p className="text-sm text-slate-600 dark:text-neutral-400 mt-1">
            Challenge yourself to earn every badge from Clown to Giga Chad.
          </p>
        </div>
        <div className="font-mono tabular-nums text-sm font-semibold text-emerald-600 dark:text-emerald-400">
          {unlockedCount} / {RANK_MILESTONES.length} Unlocked
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {RANK_MILESTONES.map((milestone) => {
          const unlocked = isMilestoneUnlocked(
            milestone,
            currentHours,
            bestStreakHours
          );
          const isCurrent = milestone.id === currentRankId;
          const activePct =
            milestone.minHours === 0
              ? 100
              : Math.min(100, Math.round((currentHours / milestone.minHours) * 100));

          return (
            <article
              key={milestone.id}
              data-testid={`milestone-card-${milestone.id}`}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                isCurrent
                  ? 'border-teal-500/70 bg-teal-500/10 dark:bg-[#084E53]/35'
                  : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#252628]'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <BadgeAvatar
                  badgeId={milestone.id}
                  alt={milestone.title}
                  sizeClass="w-14 h-14"
                  borderClass="border border-slate-300 dark:border-neutral-500"
                  locked={!unlocked}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-neutral-400">
                    <span className="font-mono tabular-nums">
                      {milestone.tierLabel}
                    </span>
                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                        <Check className="w-3.5 h-3.5" />
                        Unlocked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400 dark:text-neutral-500">
                        <Lock className="w-3.5 h-3.5" />
                        Locked
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                    {milestone.title}
                  </h2>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-neutral-300 mt-1">
                    {milestone.description}
                  </p>
                </div>
              </div>

              {!unlocked && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-neutral-400">
                    <span>Progress</span>
                    <span className="font-mono tabular-nums">{activePct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-neutral-800 overflow-hidden">
                    <div
                      className="h-full bg-[#4ADE80] rounded-full"
                      style={{ width: `${activePct}%` }}
                    />
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
