import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildApiUrl,
  DEFAULT_REMOTE_API_BASE_URL,
  normalizeApiBaseUrl,
  resolveApiBaseUrl,
} from './apiConfig';

test('normalizeApiBaseUrl strips trailing slashes and rejects non-http URLs', () => {
  assert.equal(
    normalizeApiBaseUrl('https://example.com///'),
    'https://example.com'
  );
  assert.equal(normalizeApiBaseUrl('http://10.0.2.2:3000/'), 'http://10.0.2.2:3000');
  assert.equal(normalizeApiBaseUrl('ftp://example.com'), '');
  assert.equal(normalizeApiBaseUrl('   '), '');
});

test('resolveApiBaseUrl uses relative path for normal web browser without override', () => {
  assert.equal(
    resolveApiBaseUrl({
      envApiBaseUrl: '',
      isNativePlatform: false,
      protocol: 'https:',
    }),
    ''
  );
});

test('resolveApiBaseUrl uses explicit VITE_API_BASE_URL when configured', () => {
  assert.equal(
    resolveApiBaseUrl({
      envApiBaseUrl: 'https://my-nomore-backend.example.com/',
      isNativePlatform: true,
      protocol: 'https:',
    }),
    'https://my-nomore-backend.example.com'
  );
});

test('resolveApiBaseUrl falls back to remote backend URL inside native Capacitor APK', () => {
  assert.equal(
    resolveApiBaseUrl({
      envApiBaseUrl: '',
      isNativePlatform: true,
      protocol: 'https:',
    }),
    DEFAULT_REMOTE_API_BASE_URL
  );
  assert.equal(
    resolveApiBaseUrl({
      envApiBaseUrl: '',
      isNativePlatform: false,
      protocol: 'capacitor:',
    }),
    DEFAULT_REMOTE_API_BASE_URL
  );
});

test('buildApiUrl joins base URL and path cleanly', () => {
  assert.equal(
    buildApiUrl('api/coach/respond', { isNativePlatform: false, protocol: 'https:' }),
    '/api/coach/respond'
  );
  assert.equal(
    buildApiUrl('/api/coach/respond', { isNativePlatform: true, protocol: 'https:' }),
    `${DEFAULT_REMOTE_API_BASE_URL}/api/coach/respond`
  );
});
