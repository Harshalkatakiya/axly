import type {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse
} from 'axios';
import { isAxiosError, isCancel } from 'axios';
import type { AxlyConfig } from '../types/index.js';
import { AuthError, CancelledError, RequestError } from '../utils/errors.js';
import { delay, exponentialBackoffWithJitter } from '../utils/index.js';
import type { TokenManager } from './tokenManager.js';

export interface ExecuteParams {
  instance: AxiosInstance;
  requestConfig: AxiosRequestConfig;
  config: AxlyConfig;
  retry: number;
  tokenManager: TokenManager | null;
  applyAccessToken: ((token: string | null) => void) | null;
  /** Re-attach the Authorization header to `requestConfig` after a token refresh. */
  reapplyAuthHeader: () => void;
  shouldRetry?: (err: AxiosError, attempt: number) => boolean;
  onCancel?: () => void;
}

const RETRYABLE_CODES = new Set(['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT']);

const defaultShouldRetry = (err: AxiosError): boolean => {
  if (err.code && RETRYABLE_CODES.has(err.code)) return true;
  const status = err.response?.status;
  if (status == null) return true;
  return (status >= 500 && status < 600) || status === 408 || status === 429;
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
    onCancel
  } = params;

  const predicate = shouldRetry ?? defaultShouldRetry;
  const signal = requestConfig.signal as AbortSignal | undefined;
  let refreshAttempted = false;
  let lastError: AxiosError<T> | null = null;

  for (let attempt = 0; attempt <= retry; attempt++) {
    try {
      return await instance.request<T>(requestConfig);
    } catch (err) {
      if (isCancel(err)) {
        onCancel?.();
        throw new CancelledError();
      }
      const axiosErr = err as AxiosError<T>;
      lastError = axiosErr;

      const is401 = isAxiosError(err) && err.response?.status === 401;
      if (
        is401 &&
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
          reapplyAuthHeader();
          attempt = -1;
          continue;
        } catch (refreshErr) {
          if (refreshErr instanceof CancelledError) throw refreshErr;
          if (refreshErr instanceof AuthError) {
            config.onRefreshFail?.(refreshErr);
            throw refreshErr;
          }
          if (refreshErr instanceof RequestError) throw refreshErr;
          config.onRefreshFail?.(
            refreshErr instanceof Error ? refreshErr : (
              new Error('Refresh failed')
            )
          );
          throw new AuthError('Refresh failed; authentication required');
        }
      }

      if (attempt < retry && predicate(axiosErr, attempt)) {
        try {
          await delay(exponentialBackoffWithJitter(attempt), signal);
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
