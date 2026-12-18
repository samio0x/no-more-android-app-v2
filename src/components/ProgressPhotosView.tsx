import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Columns2,
  Lock,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  filterProgressPhotos,
  pickDefaultComparePair,
  type ProgressPhotoCategory,
  type ProgressPhotoEntry,
} from '../lib/progressPhotos';
import { readAndCompressImage, type PhotoAttachment } from '../lib/imageUpload';

interface ProgressPhotosViewProps {
  photos: ProgressPhotoEntry[];
  activeStreakDays: number;
  intakeComplete: boolean;
  onAddPhoto: (input: {
    category: ProgressPhotoCategory;
    label: string;
    dataUrl: string;
    note: string;
    streakDaysAtTime: number;
  }) => Promise<void>;
  onDeletePhoto: (id: string) => Promise<void>;
  onSendPhotoToCoach: (photo: PhotoAttachment, note: string) => void;
  onBackToCoach: () => void;
}

const CATEGORY_TABS: Array<{
  id: 'all' | ProgressPhotoCategory;
  label: string;
}> = [
  { id: 'all', label: 'All' },
  { id: 'body', label: 'Body' },
  { id: 'jawline', label: 'Jawline' },
  { id: 'posture', label: 'Posture' },
];

const UPLOAD_CATEGORIES: Array<{
  id: ProgressPhotoCategory;
  label: string;
}> = [
  { id: 'body', label: 'Body Check-In' },
  { id: 'jawline', label: 'Jawline & Profile' },
  { id: 'posture', label: 'Side Posture' },
];

function formatPhotoDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function categoryBadgeLabel(category: ProgressPhotoCategory): string {
  if (category === 'body') return 'Body';
  if (category === 'jawline') return 'Jawline';
  if (category === 'posture') return 'Posture';
  return 'Other';
}

export function ProgressPhotosView({
  photos,
  activeStreakDays,
  intakeComplete,
  onAddPhoto,
  onDeletePhoto,
  onSendPhotoToCoach,
  onBackToCoach,
}: ProgressPhotosViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProgressPhotoCategory>('all');
  const [uploadCategory, setUploadCategory] = useState<ProgressPhotoCategory>('body');
  const [noteInput, setNoteInput] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);

  const [beforeId, setBeforeId] = useState<string>('');
  const [afterId, setAfterId] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = filterProgressPhotos(photos, categoryFilter);
  const defaultPair = pickDefaultComparePair(photos, categoryFilter);

  useEffect(() => {
    if (!defaultPair) {
      setBeforeId('');
      setAfterId('');
      return;
    }
    const hasBefore = filtered.some((p) => p.id === beforeId);
    const hasAfter = filtered.some((p) => p.id === afterId);
    if (!hasBefore || !hasAfter || beforeId === afterId) {
      setBeforeId(defaultPair.before.id);
      setAfterId(defaultPair.after.id);
    }
  }, [categoryFilter, defaultPair, filtered, beforeId, afterId]);

  const beforeEntry =
    filtered.find((p) => p.id === beforeId) ?? defaultPair?.before ?? null;
  const afterEntry =
    filtered.find((p) => p.id === afterId) ?? defaultPair?.after ?? null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError('');
    setUploading(true);
    try {
      const catMeta = UPLOAD_CATEGORIES.find((c) => c.id === uploadCategory);
      const label = catMeta?.label ?? 'Progress Photo';
      const result = await readAndCompressImage(file, label);
      if (!result.ok) {
        setUploadError(result.error);
        return;
      }
      await onAddPhoto({
        category: uploadCategory,
        label,
        dataUrl: result.photo.dataUrl,
        note: noteInput.trim(),
        streakDaysAtTime: activeStreakDays,
      });
      setNoteInput('');
      if (categoryFilter !== 'all' && categoryFilter !== uploadCategory) {
        setCategoryFilter(uploadCategory);
      }
    } finally {
      setUploading(false);
    }
  };

  const sendEntryToCoach = (entry: ProgressPhotoEntry) => {
    const commaIdx = entry.dataUrl.indexOf(',');
    if (commaIdx === -1) return;
    const header = entry.dataUrl.slice(0, commaIdx);
    const mimeMatch = /^data:([^;]+);base64$/i.exec(header);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const base64 = entry.dataUrl.slice(commaIdx + 1);
    onSendPhotoToCoach(
      {
        label: entry.label,
        dataUrl: entry.dataUrl,
        base64,
        mimeType,
      },
      entry.note
    );
  };

  return (
    <div data-testid="progress-photos-view" className="space-y-4 pb-3">
      <button
        type="button"
        onClick={onBackToCoach}
        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1.5 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to AI Coach
      </button>

      {/* Header */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Progress Photos
          </h1>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            <Lock className="w-3 h-3" />
            Private on device
          </span>
        </div>
        <p className="text-xs text-slate-500 dark:text-neutral-400">
          Save body, jawline, and posture check-ins to compare before and after over time.
        </p>
      </div>

      {/* Upload New Progress Photo Card */}
      <section className="rounded-2xl bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Log New Progress Photo
          </h2>
          <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-neutral-400">
            Day {activeStreakDays}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {UPLOAD_CATEGORIES.map((cat) => {
            const active = uploadCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => setUploadCategory(cat.id)}
                className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#084E53] border-teal-400 text-white'
                    : 'border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-slate-700 dark:text-neutral-300'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="progress-photo-note" className="sr-only">
            Optional photo note
          </label>
          <input
            id="progress-photo-note"
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            maxLength={120}
            placeholder="Add note (optional)..."
            className="flex-1 min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          />

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#084E53] hover:bg-[#0B666C] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <Camera className="w-4 h-4" />
            {uploading ? 'Saving...' : 'Add Photo'}
          </button>
        </div>

        {uploadError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300"
          >
            {uploadError}
          </p>
        )}
      </section>

      {/* Category Filter Tabs */}
      <div
        role="group"
        aria-label="Filter progress photos by type"
        className="flex flex-wrap gap-1.5"
      >
        {CATEGORY_TABS.map((tab) => {
          const active = categoryFilter === tab.id;
          const count =
            tab.id === 'all'
              ? photos.length
              : photos.filter((p) => p.category === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => setCategoryFilter(tab.id)}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#084E53] text-white'
                  : 'bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Before / After Comparison Card */}
      {beforeEntry && afterEntry && (
        <section
          data-testid="before-after-compare"
          className="rounded-2xl bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5 whitespace-nowrap">
              <Columns2 className="w-4 h-4 text-teal-500 shrink-0" />
              Before &amp; After
            </h2>
            <span className="font-mono tabular-nums text-[11px] text-teal-600 dark:text-teal-400 font-semibold whitespace-nowrap shrink-0">
              {afterEntry.streakDaysAtTime - beforeEntry.streakDaysAtTime > 0
                ? `${afterEntry.streakDaysAtTime - beforeEntry.streakDaysAtTime}d progress`
                : 'Side-by-side'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1.5">
              <label htmlFor="compare-before-select" className="block text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                Before
              </label>
              <select
                id="compare-before-select"
                value={beforeEntry.id}
                onChange={(e) => setBeforeId(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-[11px] font-medium text-slate-800 dark:text-white"
              >
                {filtered.map((item) => (
                  <option key={item.id} value={item.id}>
                    Day {item.streakDaysAtTime} · {formatPhotoDate(item.createdAtMs)}
                  </option>
                ))}
              </select>
              <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-slate-100 dark:bg-black border border-slate-200 dark:border-neutral-800">
                <img
                  src={beforeEntry.dataUrl}
                  alt={`Before ${beforeEntry.label} on day ${beforeEntry.streakDaysAtTime}`}
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/75 text-white font-mono text-[10px] font-semibold">
                  Day {beforeEntry.streakDaysAtTime}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="compare-after-select" className="block text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                After
              </label>
              <select
                id="compare-after-select"
                value={afterEntry.id}
                onChange={(e) => setAfterId(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-black text-[11px] font-medium text-slate-800 dark:text-white"
              >
                {filtered.map((item) => (
                  <option key={item.id} value={item.id}>
                    Day {item.streakDaysAtTime} · {formatPhotoDate(item.createdAtMs)}
                  </option>
                ))}
              </select>
              <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-slate-100 dark:bg-black border border-teal-500/40">
                <img
                  src={afterEntry.dataUrl}
                  alt={`After ${afterEntry.label} on day ${afterEntry.streakDaysAtTime}`}
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-[#084E53]/90 text-white font-mono text-[10px] font-semibold">
                  Day {afterEntry.streakDaysAtTime}
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Timeline Grid */}
      {filtered.length === 0 ? (
        <section className="rounded-2xl bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 p-6 text-center space-y-2.5">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            No Saved Photos Yet
          </h2>
          <p className="text-xs text-slate-600 dark:text-neutral-300 max-w-xs mx-auto leading-relaxed">
            Upload your starting body, jawline, or posture photo above. Photos stay private on this device and unlock Before &amp; After comparison when you add a second check-in.
          </p>
        </section>
      ) : (
        <section className="space-y-2.5">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Saved Timeline ({filtered.length})
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {filtered.map((entry) => {
              const dateLabel = formatPhotoDate(entry.createdAtMs);
              return (
                <article
                  key={entry.id}
                  data-testid="progress-photo-card"
                  className="rounded-2xl bg-white dark:bg-[#1E1F21] border border-slate-200 dark:border-neutral-800 overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-[4/5] bg-slate-100 dark:bg-black">
                    <img
                      src={entry.dataUrl}
                      alt={`${entry.label} logged ${dateLabel}`}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-semibold">
                      {categoryBadgeLabel(entry.category)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void onDeletePhoto(entry.id)}
                      aria-label={`Delete ${entry.label} from ${dateLabel}`}
                      className="absolute top-1.5 right-1.5 min-h-[30px] min-w-[30px] rounded-lg bg-black/70 hover:bg-rose-600 text-white flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="p-2.5 space-y-1.5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-neutral-400">
                        <span>{dateLabel}</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          Day {entry.streakDaysAtTime}
                        </span>
                      </div>
                      {entry.note && (
                        <p className="text-xs text-slate-700 dark:text-neutral-200 line-clamp-2 mt-1 leading-snug">
                          {entry.note}
                        </p>
                      )}
                    </div>

                    {intakeComplete && (
                      <button
                        type="button"
                        onClick={() => sendEntryToCoach(entry)}
                        className="w-full min-h-[32px] px-2 py-1 rounded-lg bg-teal-500/10 hover:bg-teal-500/20 text-teal-700 dark:text-teal-300 text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors"
                      >
                        <Sparkles className="w-3 h-3" />
                        Ask AI Check
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
