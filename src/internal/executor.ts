import type {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse
} from 'axios';
import { isAxiosError, isCancel } from 'axios';
import type { AxlyConfig, RetryDelay, ShouldRetry } from '../types/index.js';
import { AuthError, CancelledError, RequestError } from '../utils/errors.js';
import {
  delay,
  exponentialBackoffWithJitter,
  parseRetryAfter
} from '../utils/index.js';
import type { TokenManager } from './tokenManager.js';

export interface ExecuteParams {
  instance: AxiosInstance;
  requestConfig: AxiosRequestConfig;
  config: AxlyConfig;
  retry: number;
  tokenManager: TokenManager | null;
  applyAccessToken: ((token: string | null) => void) | null;
  /** Re-attach the Authorization header to `requestConfig` after a token refresh. */
  reapplyAuthHeader: () => void | Promise<void>;
  shouldRetry?: ShouldRetry;
  retryDelay?: RetryDelay;
  onCancel?: () => void;
  onRetry?: (attempt: number, delayMs: number, error: AxiosError) => void;
  /** Called when a token refresh fails; defaults to `config.onRefreshFail`. */
  onRefreshFail?: (err: Error) => void;
}

const RETRYABLE_CODES = new Set(['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT']);

// Never wait longer than this for a server-requested `Retry-After`.
const MAX_RETRY_AFTER_MS = 60_000;

export const defaultShouldRetry = (err: AxiosError): boolean => {
  if (err.code && RETRYABLE_CODES.has(err.code)) return true;
  const status = err.response?.status;
  if (status == null) return true;
  return (status >= 500 && status < 600) || status === 408 || status === 429;
};

const resolveDelay = (
  attempt: number,
  err: AxiosError,
  retryDelay: RetryDelay | undefined
): number => {
  const status = err.response?.status;
  if (status === 429 || status === 503) {
    const fromHeader = parseRetryAfter(err.response?.headers?.['retry-after']);
    if (fromHeader !== null) return Math.min(fromHeader, MAX_RETRY_AFTER_MS);
  }
  if (typeof retryDelay === 'function') return retryDelay(attempt, err);
  if (typeof retryDelay === 'number') return retryDelay;
  return exponentialBackoffWithJitter(attempt);
};

export const executeRequest = async <T>(
  params: ExecuteParams
): Promise<AxiosResponse<T>> => {
  const {
    instance,
    requestConfig,
    config,
    retry,
    tokenManager,
    applyAccessToken,
    reapplyAuthHeader,
    shouldRetry,
    retryDelay,
    onCancel,
    onRetry,
    onRefreshFail = config.onRefreshFail
  } = params;

  const predicate = shouldRetry ?? defaultShouldRetry;
  const signal = requestConfig.signal as AbortSignal | undefined;
  const meta = requestConfig.axlyMeta;
  let refreshAttempted = false;
  let lastError: AxiosError<T> | null = null;

  for (let attempt = 0; attempt <= retry; attempt++) {
    if (meta) meta.attempt = attempt;
    try {
      return await instance.request<T>(requestConfig);
    } catch (err) {
      if (isCancel(err)) {
        onCancel?.();
        throw new CancelledError();
      }
      if (!isAxiosError(err)) {
        // Something other than HTTP failed (an interceptor threw) — no retry.
        throw err;
      }
      const axiosErr = err as AxiosError<T>;
      lastError = axiosErr;

      if (
        axiosErr.response?.status === 401 &&
        !refreshAttempted &&
        config.multiToken &&
        config.refreshEndpoint &&
        tokenManager &&
        applyAccessToken
      ) {
        refreshAttempted = true;
        try {
          const tokens = await tokenManager.refreshTokens();
          applyAccessToken(tokens.accessToken);
          await reapplyAuthHeader();
          attempt = -1;
          continue;
        } catch (refreshErr) {
          if (refreshErr instanceof CancelledError) throw refreshErr;
          if (refreshErr instanceof AuthError) {
            onRefreshFail?.(refreshErr);
            throw refreshErr;
          }
          if (refreshErr instanceof RequestError) throw refreshErr;
          onRefreshFail?.(
            refreshErr instanceof Error ? refreshErr : (
              new Error('Refresh failed')
            )
          );
          throw new AuthError('Refresh failed; authentication required');
        }
      }

      if (attempt < retry && predicate(axiosErr, attempt)) {
        const waitMs = Math.max(0, resolveDelay(attempt, axiosErr, retryDelay));
        onRetry?.(attempt + 1, waitMs, axiosErr);
        try {
          await delay(waitMs, signal);
        } catch {
          onCancel?.();
          throw new CancelledError();
        }
        continue;
      }
      break;
    }
  }

  if (lastError) throw lastError;
  throw new RequestError('Request failed');
};
