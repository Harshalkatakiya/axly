export { delay } from './delay.js';

export const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null;

export const hasMessageInResponse = (
  data: unknown
): data is { message: string } =>
  isObject(data) && typeof data['message'] === 'string';

export const isBrowser =
  typeof window !== 'undefined' && typeof window.document !== 'undefined';

const HTML_TAG_RE = /<[^>]*>/g;

export const sanitizeToastMessage = (message: string): string =>
  message.indexOf('<') === -1 ?
    message.trim()
  : message.replace(HTML_TAG_RE, '').trim();

export const exponentialBackoffWithJitter = (
  attempt: number,
  base = 500,
  cap = 30000
) => Math.min(cap, base * 2 ** attempt) + Math.floor(Math.random() * base);

/** Milliseconds a `Retry-After` header asks for (seconds or HTTP date), or `null`. */
export const parseRetryAfter = (
  value: unknown,
  now = Date.now()
): number | null => {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const raw = String(value).trim();
  if (!raw) return null;
  const seconds = Number(raw);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(raw);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
};

export * from './http.js';
export * from './files.js';
export * from './idempotency.js';
export * from './pageLifecycle.js';
export * from './chunks.js';
export * from './timeout.js';
