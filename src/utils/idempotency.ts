import type { RequestOptions } from '../types/index.js';
import { getErrorStatus, getServerErrorCode } from './http.js';

export const DEFAULT_IDEMPOTENCY_HEADER = 'Idempotency-Key';
export const DEFAULT_REPLAY_HEADER = 'Idempotent-Replay';
export const DEFAULT_IN_PROGRESS_CODES: readonly string[] = [
  'IDEMPOTENT_REQUEST_IN_PROGRESS'
];
export const DEFAULT_KEY_REUSED_CODES: readonly string[] = [
  'IDEMPOTENCY_KEY_REUSED'
];

/** A fresh idempotency key: a UUID where available, a time+random id otherwise. */
export const createIdempotencyKey = (): string => {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return uuid;
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 8)}`;
};

// cyrb53 — fast, well distributed, and only has to separate one user's own
// pending writes from each other.
export const hashString = (input: string): string => {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
};

const describeFile = (value: Blob): string => {
  // No `lastModified`: a file re-compressed or rebuilt on each attempt would
  // otherwise get a new identity every time.
  const name = (value as Blob & { name?: string }).name ?? '';
  return `file:${name}:${value.size}:${value.type}`;
};

/** A stable string for a request body, files included (by name, size and type). */
export const serializeBody = (data: unknown): string => {
  if (data == null) return '';
  if (typeof data === 'string') return data;
  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    const parts: string[] = [];
    data.forEach((value, name) => {
      parts.push(
        typeof value === 'string' ?
          `${name}=${value}`
        : `${name}=${describeFile(value)}`
      );
    });
    return parts.join('&');
  }
  if (
    typeof URLSearchParams !== 'undefined' &&
    data instanceof URLSearchParams
  ) {
    return data.toString();
  }
  if (typeof Blob !== 'undefined' && data instanceof Blob)
    return describeFile(data);
  if (data instanceof ArrayBuffer) return `buffer:${data.byteLength}`;
  try {
    return JSON.stringify(data) ?? '';
  } catch {
    return '';
  }
};

/**
 * The identity of a request body, files included — for a form that owns its
 * key and must reuse it only for the SAME content.
 */
export const fingerprintBody = (data: unknown): string =>
  hashString(serializeBody(data));

/**
 * True while nobody can say whether a write landed: no response, 408, 429,
 * 5xx, or a 409 saying the first attempt is still running. Retrying these on
 * the SAME key is safe — the answer may be a replay.
 */
export const isIndeterminateError = (
  error: unknown,
  inProgressCodes: readonly string[] = DEFAULT_IN_PROGRESS_CODES
): boolean => {
  const status = getErrorStatus(error);
  if (status === undefined) return true;
  if (status === 408 || status === 429) return true;
  if (status >= 500 && status < 600) return true;
  if (status !== 409) return false;
  const code = getServerErrorCode(error);
  return code !== undefined && inProgressCodes.includes(code);
};

/**
 * The server answered and refused (validation, permission, business rule):
 * nothing was written, so the next attempt needs a NEW key.
 */
export const isDefiniteRefusal = (
  error: unknown,
  inProgressCodes?: readonly string[]
): boolean => {
  const status = getErrorStatus(error);
  if (status === undefined || status < 400 || status >= 500) return false;
  return !isIndeterminateError(error, inProgressCodes);
};

const isConflictWithCode = (
  error: unknown,
  codes: readonly string[]
): boolean => {
  if (getErrorStatus(error) !== 409) return false;
  const code = getServerErrorCode(error);
  return code !== undefined && codes.includes(code);
};

/**
 * The server refused because the first attempt on this key is STILL running.
 * Nothing to report yet — and sending another record is exactly what must not
 * happen; wait, then check.
 */
export const isRequestInProgress = (
  error: unknown,
  codes: readonly string[] = DEFAULT_IN_PROGRESS_CODES
): boolean => isConflictWithCode(error, codes);

/**
 * The key was already used by an earlier attempt with DIFFERENT content — that
 * attempt may well have created the record. Ask the user to check before
 * saving again (with a fresh key).
 */
export const isIdempotencyKeyReused = (
  error: unknown,
  codes: readonly string[] = DEFAULT_KEY_REUSED_CODES
): boolean => isConflictWithCode(error, codes);

/** True when the server answered with the STORED result of an earlier attempt. */
export const isReplayedResponse = (
  response: { headers?: unknown } | null | undefined,
  header: string = DEFAULT_REPLAY_HEADER
): boolean => {
  const headers = response?.headers as
    ({ get?: (name: string) => unknown } & Record<string, unknown>) | undefined;
  if (!headers) return false;
  const value =
    typeof headers.get === 'function' ?
      headers.get(header)
    : (headers[header.toLowerCase()] ?? headers[header]);
  return String(value) === 'true';
};

/**
 * Spread into a request to make ONE write retry-safe with a caller-owned key:
 *
 *   await request({ method: 'POST', url: '/orders', data, ...idempotentRequest(key) });
 *
 * The retries are only sound because the key travels with every attempt.
 */
export const idempotentRequest = (
  key: string,
  retry = 5
): Pick<
  RequestOptions,
  'idempotencyKey' | 'retry' | 'shouldRetry' | 'errorToast'
> => ({
  idempotencyKey: key,
  retry,
  shouldRetry: (error) => isIndeterminateError(error),
  errorToast: false
});
