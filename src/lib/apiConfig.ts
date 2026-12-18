export const DEFAULT_REMOTE_API_BASE_URL =
  'https://ais-pre-dzptkrznemcwwpzcobunln-684701052699.europe-west3.run.app';

export interface ApiUrlContext {
  envApiBaseUrl?: string;
  isNativePlatform?: boolean;
  protocol?: string;
}

export function normalizeApiBaseUrl(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed)) return '';
  return trimmed.replace(/\/+$/, '');
}

export function resolveApiBaseUrl(ctx: ApiUrlContext): string {
  const explicit = normalizeApiBaseUrl(ctx.envApiBaseUrl);
  if (explicit) return explicit;

  if (ctx.isNativePlatform || ctx.protocol === 'capacitor:' || ctx.protocol === 'file:') {
    return DEFAULT_REMOTE_API_BASE_URL;
  }

  return '';
}

export function buildApiUrl(path: string, ctx?: ApiUrlContext): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;

  if (ctx) {
    const base = resolveApiBaseUrl(ctx);
    return base ? `${base}${cleanPath}` : cleanPath;
  }

  const win =
    typeof window !== 'undefined'
      ? (window as Window & {
          Capacitor?: { isNativePlatform?: () => boolean };
        })
      : undefined;

  const isNative = Boolean(win?.Capacitor?.isNativePlatform?.());
  const protocol = win?.location?.protocol;
  const envUrl =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_API_BASE_URL === 'string'
      ? import.meta.env.VITE_API_BASE_URL
      : '';

  const base = resolveApiBaseUrl({
    envApiBaseUrl: envUrl,
    isNativePlatform: isNative,
    protocol,
  });

  return base ? `${base}${cleanPath}` : cleanPath;
}
