export type ProgressPhotoCategory = 'body' | 'jawline' | 'posture' | 'other';

export interface ProgressPhotoEntry {
  id: string;
  category: ProgressPhotoCategory;
  label: string;
  dataUrl: string;
  note: string;
  streakDaysAtTime: number;
  createdAtMs: number;
}

export function normalizePhotoCategory(rawLabel: string): ProgressPhotoCategory {
  const low = rawLabel.toLowerCase();
  if (low.includes('jaw') || low.includes('face') || low.includes('profile')) {
    return 'jawline';
  }
  if (low.includes('body') || low.includes('physique') || low.includes('upper')) {
    return 'body';
  }
  if (low.includes('posture') || low.includes('back') || low.includes('spine') || low.includes('align')) {
    return 'posture';
  }
  return 'other';
}

export function sortProgressPhotosDesc(
  photos: ProgressPhotoEntry[]
): ProgressPhotoEntry[] {
  return [...photos].sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function filterProgressPhotos(
  photos: ProgressPhotoEntry[],
  category: 'all' | ProgressPhotoCategory
): ProgressPhotoEntry[] {
  const sorted = sortProgressPhotosDesc(photos);
  if (category === 'all') return sorted;
  return sorted.filter((p) => p.category === category);
}

export function pickDefaultComparePair(
  photos: ProgressPhotoEntry[],
  category: 'all' | ProgressPhotoCategory = 'all'
): { before: ProgressPhotoEntry; after: ProgressPhotoEntry } | null {
  const filtered = filterProgressPhotos(photos, category);
  if (filtered.length < 2) return null;
  // Chronologically oldest = before, newest = after
  const oldest = filtered[filtered.length - 1];
  const newest = filtered[0];
  return { before: oldest, after: newest };
}

export function summarizeProgressPhotoTimeline(
  photos: ProgressPhotoEntry[]
): string {
  if (photos.length === 0) return 'No saved progress photos yet.';
  const counts: Record<ProgressPhotoCategory, number> = {
    body: 0,
    jawline: 0,
    posture: 0,
    other: 0,
  };
  for (const p of photos) {
    counts[p.category] = (counts[p.category] ?? 0) + 1;
  }
  const parts: string[] = [];
  if (counts.body > 0) parts.push(`${counts.body} body`);
  if (counts.jawline > 0) parts.push(`${counts.jawline} jawline`);
  if (counts.posture > 0) parts.push(`${counts.posture} posture`);
  if (counts.other > 0) parts.push(`${counts.other} other`);
  return `${photos.length} private progress photos saved (${parts.join(', ')})`;
}

// Local-only IndexedDB vault so high-resolution before/after photos stay private on device
// and never exhaust localStorage's 5MB quota.
const DB_NAME = 'nomore_progress_vault_v1';
const STORE_NAME = 'photos';
const FALLBACK_LS_KEY = 'nomore_progress_photos_fallback_v1';

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open vault'));
  });
}

function readFallbackList(): ProgressPhotoEntry[] {
  try {
    const raw = window.localStorage.getItem(FALLBACK_LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? sortProgressPhotosDesc(parsed) : [];
  } catch {
    return [];
  }
}

function writeFallbackList(items: ProgressPhotoEntry[]): void {
  try {
    window.localStorage.setItem(
      FALLBACK_LS_KEY,
      JSON.stringify(items.slice(0, 12))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadProgressPhotos(): Promise<ProgressPhotoEntry[]> {
  try {
    const db = await openVaultDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result)
          ? (req.result as ProgressPhotoEntry[])
          : [];
        resolve(sortProgressPhotosDesc(rows));
      };
      req.onerror = () => reject(req.error ?? new Error('Read failed'));
    });
  } catch {
    return readFallbackList();
  }
}

export async function saveProgressPhoto(
  input: Omit<ProgressPhotoEntry, 'id' | 'createdAtMs'> & {
    id?: string;
    createdAtMs?: number;
  }
): Promise<ProgressPhotoEntry> {
  const createdAtMs = input.createdAtMs ?? Date.now();
  const entry: ProgressPhotoEntry = {
    id:
      input.id ??
      `photo_${createdAtMs}_${Math.random().toString(36).slice(2, 7)}`,
    category: input.category,
    label: input.label.trim().slice(0, 50) || 'Progress Photo',
    dataUrl: input.dataUrl,
    note: input.note.trim().slice(0, 180),
    streakDaysAtTime: Math.max(0, Math.floor(input.streakDaysAtTime)),
    createdAtMs,
  };

  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(entry);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Write failed'));
    });
  } catch {
    const current = readFallbackList();
    writeFallbackList([entry, ...current]);
  }

  return entry;
}

export async function deleteProgressPhoto(id: string): Promise<void> {
  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Delete failed'));
    });
  } catch {
    const current = readFallbackList().filter((p) => p.id !== id);
    writeFallbackList(current);
  }
}
