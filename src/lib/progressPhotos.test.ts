import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterProgressPhotos,
  normalizePhotoCategory,
  pickDefaultComparePair,
  sortProgressPhotosDesc,
  summarizeProgressPhotoTimeline,
  type ProgressPhotoEntry,
} from './progressPhotos';

const SAMPLE_PHOTOS: ProgressPhotoEntry[] = [
  {
    id: 'p1',
    category: 'body',
    label: 'Body & Posture Photo',
    dataUrl: 'data:image/jpeg;base64,AAA',
    note: 'Day 1 baseline',
    streakDaysAtTime: 0,
    createdAtMs: 1000,
  },
  {
    id: 'p2',
    category: 'jawline',
    label: 'Jawline & Profile Photo',
    dataUrl: 'data:image/jpeg;base64,BBB',
    note: 'Side angle',
    streakDaysAtTime: 1,
    createdAtMs: 2000,
  },
  {
    id: 'p3',
    category: 'body',
    label: 'Body Check-in',
    dataUrl: 'data:image/jpeg;base64,CCC',
    note: 'Day 14 check',
    streakDaysAtTime: 14,
    createdAtMs: 3000,
  },
];

test('normalizePhotoCategory classifies labels accurately', () => {
  assert.equal(normalizePhotoCategory('Jawline & Profile Photo'), 'jawline');
  assert.equal(normalizePhotoCategory('Side Posture'), 'posture');
  assert.equal(normalizePhotoCategory('Back Alignment'), 'posture');
  assert.equal(normalizePhotoCategory('Body & Posture Photo'), 'body');
  assert.equal(normalizePhotoCategory('Home Equipment'), 'other');
});

test('sortProgressPhotosDesc orders newest first and filterProgressPhotos filters by category', () => {
  const sorted = sortProgressPhotosDesc(SAMPLE_PHOTOS);
  assert.deepEqual(
    sorted.map((p) => p.id),
    ['p3', 'p2', 'p1']
  );

  const bodyOnly = filterProgressPhotos(SAMPLE_PHOTOS, 'body');
  assert.deepEqual(
    bodyOnly.map((p) => p.id),
    ['p3', 'p1']
  );
});

test('pickDefaultComparePair pairs earliest Before and latest After within filter', () => {
  const bodyPair = pickDefaultComparePair(SAMPLE_PHOTOS, 'body');
  assert.ok(bodyPair);
  assert.equal(bodyPair.before.id, 'p1');
  assert.equal(bodyPair.after.id, 'p3');

  const jawlinePair = pickDefaultComparePair(SAMPLE_PHOTOS, 'jawline');
  assert.equal(jawlinePair, null);
});

test('summarizeProgressPhotoTimeline returns clean summary', () => {
  assert.equal(
    summarizeProgressPhotoTimeline([]),
    'No saved progress photos yet.'
  );
  assert.equal(
    summarizeProgressPhotoTimeline(SAMPLE_PHOTOS),
    '3 private progress photos saved (2 body, 1 jawline)'
  );
});
