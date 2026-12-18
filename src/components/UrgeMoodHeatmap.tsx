import { useMemo, useState } from 'react';
import { Flame, Grid3X3 } from 'lucide-react';
import type { CheckInMood, DailyCheckIn } from '../lib/checkinEngine';
import {
  buildWeeklyUrgeMoodHeatmap,
  HEATMAP_TIME_SLOTS,
  HEATMAP_WEEKDAYS,
  type AnalyticsRangeDays,
  type HeatmapCell,
} from '../lib/analyticsEngine';

interface UrgeMoodHeatmapProps {
  checkIns: DailyCheckIn[];
  rangeDays: AnalyticsRangeDays;
}

type HeatmapMode = 'urge' | 'mood';

const MOOD_STYLES: Record<
  CheckInMood,
  { cellClass: string; swatchClass: string; shortCode: string }
> = {
  'Locked In': {
    cellClass:
      'bg-emerald-500/80 dark:bg-emerald-500/75 text-white border-emerald-400/50',
    swatchClass: 'bg-emerald-500',
    shortCode: 'L',
  },
  Calm: {
    cellClass:
      'bg-teal-500/75 dark:bg-teal-500/70 text-white border-teal-400/50',
    swatchClass: 'bg-teal-500',
    shortCode: 'C',
  },
  Tired: {
    cellClass:
      'bg-slate-400/80 dark:bg-slate-600/80 text-white border-slate-400/50',
    swatchClass: 'bg-slate-500',
    shortCode: 'T',
  },
  Restless: {
    cellClass:
      'bg-amber-500/85 dark:bg-amber-500/80 text-slate-950 border-amber-400/60',
    swatchClass: 'bg-amber-500',
    shortCode: 'R',
  },
  Stressed: {
    cellClass:
      'bg-rose-500/85 dark:bg-rose-500/85 text-white border-rose-400/60',
    swatchClass: 'bg-rose-500',
    shortCode: 'S',
  },
};

function getUrgeCellClass(avgUrge: number | null): string {
  if (avgUrge === null) {
    return 'bg-slate-100 dark:bg-[#141517] border-slate-200/80 dark:border-neutral-800/90 text-transparent';
  }
  if (avgUrge >= 4.5) {
    return 'bg-rose-600 dark:bg-rose-500 text-white border-rose-400/70';
  }
  if (avgUrge >= 3.5) {
    return 'bg-orange-500 dark:bg-orange-500/90 text-white border-orange-400/70';
  }
  if (avgUrge >= 2.5) {
    return 'bg-amber-400 dark:bg-amber-500/80 text-slate-950 border-amber-300/70';
  }
  if (avgUrge >= 1.5) {
    return 'bg-teal-500/75 dark:bg-teal-500/70 text-white border-teal-400/60';
  }
  return 'bg-emerald-500/70 dark:bg-emerald-500/65 text-white border-emerald-400/50';
}

export function UrgeMoodHeatmap({ checkIns, rangeDays }: UrgeMoodHeatmapProps) {
  const [mode, setMode] = useState<HeatmapMode>('urge');
  const [selectedCellId, setSelectedCellId] = useState<string | null>(null);

  const heatmap = useMemo(
    () => buildWeeklyUrgeMoodHeatmap(checkIns, rangeDays),
    [checkIns, rangeDays]
  );

  const selectedCell: HeatmapCell | null = useMemo(() => {
    if (!selectedCellId) return null;
    const match = heatmap.cells.find((c) => c.id === selectedCellId && c.count > 0);
    return match ?? null;
  }, [heatmap.cells, selectedCellId]);

  const { insight } = heatmap;

  return (
    <section
      data-testid="chart-urge-mood-heatmap"
      className="rounded-2xl bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 p-4 space-y-3"
    >
      {/* Header + Mode Switcher */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Grid3X3 className="w-4 h-4 text-teal-500 shrink-0" />
            <span>Urge &amp; Mood Heatmap</span>
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
            High-risk days &amp; trigger times ({rangeDays}D)
          </p>
        </div>

        <div
          role="group"
          aria-label="Heatmap metric mode"
          className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-[#141517] border border-slate-200 dark:border-neutral-800 shrink-0"
        >
          <button
            type="button"
            aria-pressed={mode === 'urge'}
            onClick={() => setMode('urge')}
            className={`min-h-[28px] px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
              mode === 'urge'
                ? 'bg-[#084E53] text-white'
                : 'text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Urge
          </button>
          <button
            type="button"
            aria-pressed={mode === 'mood'}
            onClick={() => setMode('mood')}
            className={`min-h-[28px] px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
              mode === 'mood'
                ? 'bg-[#084E53] text-white'
                : 'text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Mood
          </button>
        </div>
      </div>

      {/* Peak Risk Insights Strip */}
      {insight.totalLoggedInWindow > 0 ? (
        <div
          data-testid="heatmap-risk-summary"
          className="grid grid-cols-2 gap-2"
        >
          <div className="rounded-xl bg-slate-50 dark:bg-[#161719] border border-slate-200/80 dark:border-neutral-800 px-3 py-2">
            <p className="text-[10px] font-medium text-slate-500 dark:text-neutral-400">
              Peak Risk Day
            </p>
            <p className="font-mono tabular-nums text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1 mt-0.5">
              {insight.peakDay && insight.peakDay.avgUrge >= 4 && (
                <Flame className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              )}
              <span>
                {insight.peakDay
                  ? `${insight.peakDay.label} (${insight.peakDay.avgUrge}/5)`
                  : '—'}
              </span>
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-[#161719] border border-slate-200/80 dark:border-neutral-800 px-3 py-2">
            <p className="text-[10px] font-medium text-slate-500 dark:text-neutral-400">
              Peak Trigger Time
            </p>
            <p className="font-mono tabular-nums text-xs font-bold text-slate-900 dark:text-white mt-0.5 truncate">
              {insight.peakSlot
                ? `${insight.peakSlot.label} (${insight.peakSlot.hoursLabel})`
                : '—'}
            </p>
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-500 dark:text-neutral-400 rounded-xl bg-slate-50 dark:bg-[#161719] border border-slate-200/80 dark:border-neutral-800 px-3 py-2.5">
          No check-ins recorded in the last {rangeDays} days.
        </p>
      )}

      {/* Heatmap Matrix: Time-of-Day Rows × Weekday Columns */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-[42px_repeat(7,minmax(0,1fr))] gap-1 items-center">
          <span className="sr-only">Time slot</span>
          <span aria-hidden="true" />
          {HEATMAP_WEEKDAYS.map((day) => (
            <span
              key={day}
              className="text-center text-[10px] font-mono font-semibold text-slate-500 dark:text-neutral-400"
            >
              {day}
            </span>
          ))}
        </div>

        <div className="space-y-1">
          {heatmap.rows.map((row, rowIdx) => {
            const slotMeta = HEATMAP_TIME_SLOTS[rowIdx];
            return (
              <div
                key={slotMeta.id}
                className="grid grid-cols-[42px_repeat(7,minmax(0,1fr))] gap-1 items-center"
              >
                <span
                  title={`${slotMeta.label} (${slotMeta.hoursLabel})`}
                  className="text-[10px] font-mono font-medium text-slate-500 dark:text-neutral-400 whitespace-nowrap"
                >
                  {slotMeta.shortLabel}
                </span>

                {row.map((cell) => {
                  const hasData = cell.count > 0;
                  const isSelected = selectedCell?.id === cell.id;
                  const moodStyle = cell.dominantMood
                    ? MOOD_STYLES[cell.dominantMood]
                    : null;

                  const cellClass =
                    mode === 'urge'
                      ? getUrgeCellClass(cell.avgUrge)
                      : hasData && moodStyle
                      ? moodStyle.cellClass
                      : 'bg-slate-100 dark:bg-[#141517] border-slate-200/80 dark:border-neutral-800/90 text-transparent';

                  const displayText = !hasData
                    ? '·'
                    : mode === 'urge'
                    ? String(cell.avgUrge)
                    : moodStyle?.shortCode ?? '·';

                  const accessibleLabel = hasData
                    ? `${cell.weekdayLabel} ${cell.slotLabel}: urge ${cell.avgUrge} out of 5, mood ${cell.dominantMood}, ${cell.count} ${cell.count === 1 ? 'log' : 'logs'}`
                    : `${cell.weekdayLabel} ${cell.slotLabel}: no check-ins`;

                  return (
                    <button
                      key={cell.id}
                      type="button"
                      disabled={!hasData}
                      data-testid={`heatmap-cell-${cell.id}`}
                      aria-label={accessibleLabel}
                      aria-pressed={isSelected}
                      onClick={() =>
                        setSelectedCellId((prev) =>
                          prev === cell.id ? null : cell.id
                        )
                      }
                      className={`h-8 rounded-lg border text-[11px] font-mono font-bold tabular-nums flex items-center justify-center transition-transform ${cellClass} ${
                        hasData ? 'cursor-pointer hover:scale-[1.04]' : 'cursor-default'
                      } ${isSelected ? 'ring-2 ring-white dark:ring-white ring-offset-1 ring-offset-slate-900' : ''}`}
                    >
                      {displayText}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Cell Readout */}
      {selectedCell && (
        <div
          data-testid="heatmap-selected-detail"
          className="rounded-xl bg-slate-50 dark:bg-[#161719] border border-teal-500/40 px-3 py-2 flex items-center justify-between gap-2 text-xs"
        >
          <div className="min-w-0">
            <p className="font-semibold text-slate-900 dark:text-white truncate">
              {selectedCell.weekdayLabel} · {selectedCell.slotLabel}{' '}
              <span className="font-mono text-[10px] font-normal text-slate-500 dark:text-neutral-400">
                ({selectedCell.hoursLabel})
              </span>
            </p>
            <p className="text-[11px] text-slate-600 dark:text-neutral-300 mt-0.5">
              Mood: <span className="font-semibold">{selectedCell.dominantMood}</span>
              {' · '}
              {selectedCell.count} {selectedCell.count === 1 ? 'log' : 'logs'}
            </p>
          </div>
          <span className="font-mono tabular-nums text-xs font-bold text-amber-600 dark:text-amber-400 shrink-0">
            Urge {selectedCell.avgUrge}/5
          </span>
        </div>
      )}

      {/* Legend */}
      <div className="pt-1 border-t border-slate-200/70 dark:border-neutral-800/80">
        {mode === 'urge' ? (
          <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-neutral-400">
            <span>Calm (1)</span>
            <div className="flex items-center gap-1" aria-hidden="true">
              <span className="w-3.5 h-2.5 rounded-sm bg-emerald-500/70" />
              <span className="w-3.5 h-2.5 rounded-sm bg-teal-500/75" />
              <span className="w-3.5 h-2.5 rounded-sm bg-amber-400" />
              <span className="w-3.5 h-2.5 rounded-sm bg-orange-500" />
              <span className="w-3.5 h-2.5 rounded-sm bg-rose-600" />
            </div>
            <span>High Risk (5)</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 text-[10px] text-slate-600 dark:text-neutral-300">
            {(Object.keys(MOOD_STYLES) as CheckInMood[]).map((mood) => (
              <span key={mood} className="inline-flex items-center gap-1">
                <span
                  className={`w-2.5 h-2.5 rounded-sm ${MOOD_STYLES[mood].swatchClass}`}
                />
                <span>
                  {MOOD_STYLES[mood].shortCode}: {mood}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
