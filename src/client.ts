/* global AbortController, FormData */
import {
  AxiosHeaders,
  create as createAxios,
  isAxiosError,
  isCancel,
  AxiosError,
  AxiosInstance,
  AxiosProgressEvent,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig
} from 'axios';
import {
  AxlyClient,
  AxlyClientOptions,
  AxlyConfig,
  AxlyEventMap,
  AxlyRequestMeta,
  ContentType,
  DataRequestOptions,
  DownloadOptions,
  DownloadResult,
  EventHandler,
  InvalidateOptions,
  MaybePromise,
  RequestOptions,
  StateData,
  StateUpdater,
  TimeoutContext,
  ToastHandler,
  UploadOptions
} from './types/index.js';
import {
  hasMessageInResponse,
  isBrowser,
  sanitizeToastMessage
} from './utils/index.js';
import { AuthError, CancelledError, RequestError } from './utils/errors.js';
import { extractServerMessage, readBlobData } from './utils/http.js';
import {
  DEFAULT_IDEMPOTENCY_HEADER,
  isIndeterminateError
} from './utils/idempotency.js';
import {
  parseContentDispositionFileName,
  saveBlobAsFile
} from './utils/files.js';
import {
  installPageLifecycle,
  isPageTerminating
} from './utils/pageLifecycle.js';
import { Emitter } from './internal/emitter.js';
import { TokenManager } from './internal/tokenManager.js';
import { CacheStore } from './internal/cache.js';
import { InflightMap } from './internal/deduper.js';
import { buildRequestKey } from './internal/requestKey.js';
import { executeRequest } from './internal/executor.js';
import {
  IdempotencyManager,
  type PreparedKey
} from './internal/idempotency.js';
import { ServerClock } from './internal/serverClock.js';

interface ResponseWithData {
  message: string;
}

interface ConfigRuntime {
  configId: string;
  config: AxlyConfig;
  instance: AxiosInstance;
  tokenManager: TokenManager;
  applyAccessToken: (token: string | null) => void;
  setDefaultHeader: (
    name: string,
    value: string | number | boolean | null
  ) => void;
  idempotency: IdempotencyManager | null;
  clock: ServerClock | null;
  unauthorizedFlight: Promise<void> | null;
}

// Internal knobs for `upload` / `download`, which have their own default
// timeouts — a numeric `config.timeout` meant for JSON calls must not cut off
// a large transfer.
interface InternalRequestOptions {
  defaultTimeout?: number;
}

const DEFAULT_TIMEOUT_MS = 100_000;
const UPLOAD_TIMEOUT_MS = 120_000;
const DOWNLOAD_TIMEOUT_MS = 15 * 60 * 1000;

const isAxlyConfig = (input: unknown): input is AxlyConfig =>
  typeof input === 'object' &&
  input !== null &&
  'baseURL' in input &&
  typeof (input as Record<string, unknown>)['baseURL'] === 'string';

const normalizeConfigs = <CM extends Record<string, AxlyConfig>>(
  configInput: CM | AxlyConfig
): CM =>
  isAxlyConfig(configInput) ?
    ({ default: configInput as AxlyConfig } as unknown as CM)
  : (configInput as CM);

const isPromiseLike = <T>(value: unknown): value is PromiseLike<T> =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { then?: unknown }).then === 'function';

const resetState: StateData = {
  isLoading: false,
  status: 'idle',
  uploadProgress: 0,
  downloadProgress: 0,
  abortController: null
};

const successState: StateData = {
  isLoading: false,
  status: 'success',
  uploadProgress: 100,
  downloadProgress: 100,
  abortController: null
};

const formatAuthHeaderValue = (
  token: string,
  scheme: string | null | undefined
): string => {
  if (scheme === undefined) return `Bearer ${token}`;
  if (scheme === null || scheme === '') return token;
  return `${scheme} ${token}`;
};

const staticToken = (config: AxlyConfig): string | null =>
  (config.multiToken ? config.accessToken : config.token) ?? null;

// The token for this request: the getter when there is one (read every time,
// so it can depend on the current user/route), else the stored token.
const resolveAccessToken = (
  config: AxlyConfig
): MaybePromise<string | null> => {
  const getter = config.tokenCallbacks?.getAccessToken;
  if (!getter) return staticToken(config);
  const value = getter();
  if (isPromiseLike<string | null | undefined>(value)) {
    return Promise.resolve(value).then((t) => t ?? staticToken(config));
  }
  return value ?? staticToken(config);
};

// Case-insensitive header read across plain objects and `AxiosHeaders`.
const readHeader = (headers: unknown, name: string): string | null => {
  if (typeof headers !== 'object' || headers === null) return null;
  const getter = (headers as { get?: unknown }).get;
  if (typeof getter === 'function') {
    const value: unknown = getter.call(headers, name);
    if (value != null && value !== false) return String(value);
  }
  const lower = name.toLowerCase();
  const record = headers as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key.toLowerCase() !== lower) continue;
    const value = record[key];
    return value == null || value === false ? null : String(value);
  }
  return null;
};

const isBodyWithOwnContentType = (data: unknown): boolean =>
  (typeof FormData !== 'undefined' && data instanceof FormData) ||
  (typeof URLSearchParams !== 'undefined' && data instanceof URLSearchParams) ||
  (typeof Blob !== 'undefined' && data instanceof Blob) ||
  data instanceof ArrayBuffer;

const isCancellation = (err: unknown): boolean =>
  err instanceof CancelledError || isCancel(err);

// Returns a progress listener that only fires when the rounded percentage
// actually changes, so large transfers don't flood React with state updates.
const createProgressListener = (
  onPercent: (percent: number) => void
): ((event: AxiosProgressEvent) => void) => {
  let last = -1;
  return (event) => {
    if (!event.total) return;
    const percent = Math.min(
      100,
      Math.round((event.loaded * 100) / event.total)
    );
    if (percent === last) return;
    last = percent;
    onPercent(percent);
  };
};

// One signal for axios out of the caller's `signal` and the `cancelable`
// controller. The listener is removed once the request settles.
const linkSignals = (
  external: AbortSignal | undefined,
  controller: AbortController | undefined
): { signal: AbortSignal | undefined; release: () => void } => {
  if (!external || !controller) {
    return { signal: controller?.signal ?? external, release: () => {} };
  }
  if (external.aborted) {
    controller.abort(external.reason);
    return { signal: controller.signal, release: () => {} };
  }
  const forward = (): void => controller.abort(external.reason);
  external.addEventListener('abort', forward, { once: true });
  return {
    signal: controller.signal,
    release: () => external.removeEventListener('abort', forward)
  };
};

// Two call shapes: one config (id `'default'`), or a map of named configs
// whose keys become the typed `configId`s. Separate overloads (rather than a
// `CM | AxlyConfig` union) let TypeScript infer the map without casts.
export interface CreateAxlyClient {
  (
    config: AxlyConfig,
    clientOptions?: AxlyClientOptions<'default'>
  ): AxlyClient<'default'>;
  <CM extends Record<string, AxlyConfig>>(
    configs: CM,
    clientOptions?: AxlyClientOptions<keyof CM & string>
  ): AxlyClient<keyof CM & string>;
}

const createClient = <CM extends Record<string, AxlyConfig>>(
  configInput: CM | AxlyConfig,
  clientOptions: AxlyClientOptions<keyof CM & string> = {}
): AxlyClient<keyof CM & string> => {
  const configs: CM = normalizeConfigs<CM>(configInput);
  type CMKey = keyof CM & string;

  const configIds = Object.keys(configs) as CMKey[];
  const defaultConfigId: CMKey =
    clientOptions.defaultConfigId ??
    (configIds.includes('default' as CMKey) ?
      ('default' as CMKey)
    : (configIds[0] ?? ('default' as CMKey)));

  const emitter = new Emitter();
  const cache = new CacheStore(clientOptions.cacheMaxEntries ?? 500);
  const deduper = new InflightMap();
  const runtimes: Map<CMKey, ConfigRuntime> = new Map();

  const emit = <E extends keyof AxlyEventMap>(
    event: E,
    build: () => AxlyEventMap[E]
  ): void => {
    // Payloads are only built when someone listens.
    if (emitter.has(event)) emitter.emit(event, ...build());
  };

  installPageLifecycle();

  for (const configId of configIds) {
    const config = configs[configId] as AxlyConfig;
    const instance = createAxios({
      ...config.axiosConfig,
      baseURL: config.baseURL,
      ...(config.withCredentials !== undefined && {
        withCredentials: config.withCredentials
      })
    });

    config.requestInterceptors?.forEach((interceptor) =>
      instance.interceptors.request.use(
        interceptor as (
          c: InternalAxiosRequestConfig
        ) => Promise<InternalAxiosRequestConfig>
      )
    );
    config.responseInterceptors?.forEach((interceptor) =>
      instance.interceptors.response.use(interceptor)
    );

    const commonHeaders = new AxiosHeaders(
      instance.defaults.headers.common as Record<string, string>
    );
    instance.defaults.headers.common =
      commonHeaders as typeof instance.defaults.headers.common;

    if (config.headers && typeof config.headers !== 'function') {
      for (const [name, value] of Object.entries(config.headers)) {
        commonHeaders.set(name, value);
      }
    }

    // A dynamic getter is read per request; a stale token must never linger in
    // the shared defaults, so only static tokens live there.
    const applyAccessToken = (token: string | null): void => {
      if (token && !config.tokenCallbacks?.getAccessToken) {
        commonHeaders.set(
          'Authorization',
          formatAuthHeaderValue(token, config.authScheme)
        );
      } else {
        commonHeaders.delete('Authorization');
      }
    };

    const setDefaultHeader = (
      name: string,
      value: string | number | boolean | null
    ): void => {
      if (value == null) commonHeaders.delete(name);
      else commonHeaders.set(name, String(value));
    };

    const tokenManager = new TokenManager(
      config,
      () => instance,
      applyAccessToken,
      (tokens) => emit('refresh', () => [tokens])
    );

    const idempotencyOpt = config.idempotency;
    const idempotency =
      idempotencyOpt ?
        new IdempotencyManager(
          configId,
          idempotencyOpt === true ? {} : idempotencyOpt
        )
      : null;

    runtimes.set(configId, {
      configId,
      config,
      instance,
      tokenManager,
      applyAccessToken,
      setDefaultHeader,
      idempotency,
      clock: config.trackServerTime ? new ServerClock() : null,
      unauthorizedFlight: null
    });

    const initial =
      config.tokenCallbacks?.getAccessToken ? null : staticToken(config);
    applyAccessToken(initial);
  }

  const requireRuntime = (configId: CMKey): ConfigRuntime => {
    const rt = runtimes.get(configId);
    if (!rt) throw new Error(`Config ${configId} not found`);
    return rt;
  };

  const applyStateReset = (
    stateUpdater: StateUpdater | undefined,
    status: StateData['status']
  ): void => {
    if (!stateUpdater) return;
    stateUpdater(
      status === 'success' ? successState : { ...resetState, status }
    );
  };

  const resolveTimeout = (
    config: AxlyConfig,
    explicit: number | undefined,
    ctx: TimeoutContext,
    internal: InternalRequestOptions
  ): number => {
    if (explicit !== undefined) return explicit;
    const policy = config.timeout;
    if (typeof policy === 'function') {
      const chosen = policy(ctx);
      if (chosen !== undefined) return chosen;
    } else if (policy !== undefined && internal.defaultTimeout === undefined) {
      return policy;
    }
    return internal.defaultTimeout ?? DEFAULT_TIMEOUT_MS;
  };

  // Sets (or refreshes) the Authorization header for this request unless the
  // caller supplied their own.
  const attachAuthHeader = (
    headers: Record<string, string>,
    config: AxlyConfig
  ): void | Promise<void> => {
    const apply = (token: string | null): void => {
      if (token) {
        headers['Authorization'] = formatAuthHeaderValue(
          token,
          config.authScheme
        );
      }
    };
    const token = resolveAccessToken(config);
    if (isPromiseLike<string | null>(token)) return token.then(apply);
    apply(token);
  };

  const buildRequestConfig = <D>(
    rt: ConfigRuntime,
    options: RequestOptions<D, CMKey>,
    upperMethod: string,
    stateUpdater: StateUpdater | undefined,
    signal: AbortSignal | undefined,
    meta: AxlyRequestMeta,
    internal: InternalRequestOptions
  ): { cfg: AxiosRequestConfig; headers: Record<string, string> } => {
    const {
      method,
      data,
      url,
      contentType: rawContentType,
      customHeaders,
      responseType = 'json',
      params,
      baseURL,
      onUploadProgress,
      onDownloadProgress,
      withCredentials,
      axiosOptions
    } = options;
    const { config } = rt;

    const headers: Record<string, string> = {};
    if (typeof config.headers === 'function') {
      for (const [name, value] of Object.entries(config.headers())) {
        if (value != null) headers[name] = String(value);
      }
    }
    if (customHeaders) Object.assign(headers, customHeaders);

    const contentType =
      rawContentType ??
      (data === undefined || isBodyWithOwnContentType(data) ?
        undefined
      : 'application/json');
    if (contentType) headers['Content-Type'] = contentType as ContentType;
    // A bare `multipart/form-data` (no boundary) on a FormData body would
    // break parsing server-side — let the runtime set it with its boundary.
    if (typeof FormData !== 'undefined' && data instanceof FormData) {
      for (const name of Object.keys(headers)) {
        if (
          name.toLowerCase() === 'content-type' &&
          /^multipart\/form-data\s*$/i.test(headers[name] ?? '')
        ) {
          delete headers[name];
        }
      }
    }

    const cfg: AxiosRequestConfig = {
      ...axiosOptions,
      method,
      url,
      data,
      params,
      responseType,
      timeout: resolveTimeout(
        config,
        options.timeout,
        { configId: rt.configId, method: upperMethod, url, responseType, data },
        internal
      ),
      baseURL,
      headers,
      axlyMeta: meta
    };
    if (withCredentials !== undefined) cfg.withCredentials = withCredentials;

    // Only register progress listeners when someone consumes them — axios
    // skips progress tracking entirely when no listener is attached.
    const stateUpload =
      !!stateUpdater && stateUpdater.trackUploadProgress !== false;
    const stateDownload =
      !!stateUpdater && stateUpdater.trackDownloadProgress !== false;
    if (stateUpload || onUploadProgress) {
      cfg.onUploadProgress = createProgressListener((percent) => {
        if (stateUpload) {
          stateUpdater?.((prev) => ({ ...prev, uploadProgress: percent }));
        }
        onUploadProgress?.(percent);
      });
    }
    if (stateDownload || onDownloadProgress) {
      cfg.onDownloadProgress = createProgressListener((percent) => {
        if (stateDownload) {
          stateUpdater?.((prev) => ({ ...prev, downloadProgress: percent }));
        }
        onDownloadProgress?.(percent);
      });
    }
    if (signal) cfg.signal = signal;
    return { cfg, headers };
  };

  const runUnauthorized = (
    rt: ConfigRuntime,
    err: AxiosError
  ): Promise<void> => {
    const handler = rt.config.onUnauthorized;
    if (!handler) return Promise.resolve();
    // Concurrent 401s (a burst of polls failing together) share one call.
    rt.unauthorizedFlight ??= Promise.resolve()
      .then(() => handler(err))
      .catch(() => {
        // a failing handler must not replace the request's own error
      })
      .finally(() => {
        rt.unauthorizedFlight = null;
      });
    return rt.unauthorizedFlight;
  };

  const requestInternal = async <T = unknown, D = unknown>(
    options: RequestOptions<D, CMKey>,
    stateUpdater: StateUpdater | undefined,
    internal: InternalRequestOptions
  ): Promise<AxiosResponse<T>> => {
    const configId = options.configId ?? defaultConfigId;
    const rt = requireRuntime(configId);
    const { config, instance, tokenManager, applyAccessToken } = rt;

    const {
      method,
      url,
      params,
      data,
      customHeaders,
      toastHandler: optionsToastHandler,
      successToast = false,
      errorToast = false,
      customToastMessage,
      customToastMessageType = 'success',
      customErrorToastMessage,
      customErrorToastMessageType = 'error',
      retry = 0,
      retryDelay = config.retryDelay,
      cancelable = false,
      onCancel,
      dedupe = false,
      cache: cacheOpt = false
    } = options;

    const effectiveToastHandler: ToastHandler | undefined =
      isBrowser ? (optionsToastHandler ?? config.toastHandler) : undefined;

    const upperMethod = method ? method.toUpperCase() : 'GET';
    const isGetMethod = upperMethod === 'GET';
    const cacheEnabled = isGetMethod && cacheOpt !== false;
    const shouldDedupe = isGetMethod && (dedupe || !!config.dedupeRequests);
    const cacheObj = typeof cacheOpt === 'object' ? cacheOpt : undefined;
    const ttlMs = cacheObj?.ttl ?? 300_000;
    const swrMs = cacheObj?.staleWhileRevalidate ?? 0;

    // The key is only needed for cache/dedupe; skip the serialization otherwise.
    // A blob download and a JSON read of the same URL must never share an
    // entry, nor may two base URLs.
    const cacheKey =
      cacheEnabled || shouldDedupe ?
        buildRequestKey(
          upperMethod,
          url,
          params,
          configId,
          customHeaders,
          [
            options.responseType && options.responseType !== 'json' ?
              `rt=${options.responseType}`
            : '',
            options.baseURL ? `base=${options.baseURL}` : '',
            cacheObj?.key ?? ''
          ]
            .filter(Boolean)
            .join('|') || undefined
        )
      : '';

    // Cache lookup
    if (cacheEnabled) {
      const lookup = cache.get<T>(cacheKey);
      if (lookup.status === 'fresh') return lookup.response;
      if (lookup.status === 'stale') {
        if (cache.markRefreshing(cacheKey)) {
          const generation = cache.generation;
          void (async () => {
            try {
              const meta: AxlyRequestMeta = {
                configId,
                startedAt: Date.now(),
                attempt: 0,
                ...(options.context && { context: options.context })
              };
              const { cfg, headers } = buildRequestConfig(
                rt,
                options,
                upperMethod,
                undefined,
                undefined,
                meta,
                internal
              );
              const callerAuth = readHeader(headers, 'Authorization') !== null;
              if (!callerAuth) await attachAuthHeader(headers, config);
              const fresh = await executeRequest<T>({
                instance,
                requestConfig: cfg,
                config,
                retry,
                tokenManager,
                applyAccessToken,
                reapplyAuthHeader: () =>
                  callerAuth ? undefined : attachAuthHeader(headers, config),
                shouldRetry: options.shouldRetry ?? config.shouldRetry,
                retryDelay
              });
              if (cache.generation === generation) {
                cache.set(cacheKey, fresh, ttlMs, swrMs);
              }
            } catch {
              // Background refresh errors are swallowed by design
            } finally {
              cache.clearRefreshing(cacheKey);
            }
          })();
        }
        return lookup.response;
      }
    }

    // Deduplication
    if (shouldDedupe) {
      const inflight = deduper.get<T>(cacheKey);
      if (inflight) return inflight;
    }

    const abortController = cancelable ? new AbortController() : undefined;
    const linked = linkSignals(options.signal, abortController);
    stateUpdater?.({
      isLoading: true,
      status: 'loading',
      uploadProgress: 0,
      downloadProgress: 0,
      abortController: abortController ?? null
    });

    const meta: AxlyRequestMeta = {
      configId,
      startedAt: Date.now(),
      attempt: 0,
      ...(options.context && { context: options.context })
    };
    // A response that was in flight across an `invalidate()` is not cached.
    const generationAtStart = cache.generation;
    const { cfg: requestConfig, headers } = buildRequestConfig(
      rt,
      options,
      upperMethod,
      stateUpdater,
      linked.signal,
      meta,
      internal
    );
    const callerAuth = readHeader(headers, 'Authorization') !== null;

    // A 401 for a token that is no longer the current one (signed out, or
    // signed in as someone else while the request was in flight) says nothing
    // about the session in use now.
    const isStaleAuth = async (sentAuth: string): Promise<boolean> => {
      if (callerAuth || config.ignoreStaleUnauthorized === false) return false;
      const current: Record<string, string> = {};
      await attachAuthHeader(current, config);
      return current['Authorization'] !== sentAuth;
    };

    // Idempotency: an explicit key always goes out; automatic keys (and
    // in-flight coalescing) only when the config enables them.
    const idem = rt.idempotency;
    let prepared: PreparedKey | null = null;
    if (options.idempotencyKey !== false) {
      const headerName = idem?.header ?? DEFAULT_IDEMPOTENCY_HEADER;
      const fromHeaders =
        readHeader(customHeaders, headerName) ??
        readHeader(customHeaders, `x-${headerName}`);
      const explicitKey =
        typeof options.idempotencyKey === 'string' ?
          options.idempotencyKey
        : fromHeaders;
      if (idem?.appliesTo(upperMethod)) {
        prepared = idem.prepare(
          upperMethod,
          `${options.baseURL ?? config.baseURL}|${url}`,
          params,
          data,
          explicitKey
        );
      } else if (explicitKey !== null) {
        prepared = { key: explicitKey, flight: '', fingerprint: null };
      }
      if (prepared) {
        if (fromHeaders === null) headers[headerName] = prepared.key;
        meta.idempotencyKey = prepared.key;
      }
    }

    // A keyed write is safe to retry on anything indeterminate, including the
    // server's "first attempt still running" 409.
    const resolvedShouldRetry =
      options.shouldRetry ??
      config.shouldRetry ??
      (prepared ?
        (err: AxiosError) => isIndeterminateError(err, idem?.inProgressCodes)
      : undefined);

    const eventBase = () => ({
      configId,
      method: upperMethod,
      url,
      config: requestConfig
    });

    const handleSuccess = (response: AxiosResponse<T>): AxiosResponse<T> => {
      applyStateReset(stateUpdater, 'success');
      rt.clock?.record(response, meta.startedAt);
      emit('response', () => [
        {
          ...eventBase(),
          status: response.status,
          durationMs: Date.now() - meta.startedAt,
          response
        }
      ]);
      if (successToast && effectiveToastHandler) {
        const msg =
          customToastMessage ??
          (hasMessageInResponse(response.data) ?
            (response.data as ResponseWithData).message
          : undefined);
        if (msg)
          effectiveToastHandler(
            sanitizeToastMessage(msg),
            customToastMessageType
          );
      }
      if (cacheEnabled && cache.generation === generationAtStart) {
        cache.set(cacheKey, response, ttlMs, swrMs);
      }
      return response;
    };

    const handleError = async (err: unknown): Promise<AxiosResponse<T>> => {
      // Pass through our own error classes unchanged — they already carry the right context.
      if (
        err instanceof CancelledError ||
        err instanceof AuthError ||
        err instanceof RequestError
      ) {
        applyStateReset(stateUpdater, 'error');
        throw err;
      }
      if (!isAxiosError(err)) {
        applyStateReset(stateUpdater, 'error');
        if (err instanceof Error) throw new RequestError(err.message, err);
        throw new RequestError('Request failed', err);
      }

      // A `responseType: 'blob'` error body is unreadable as-is; turn it back
      // into JSON/text so the server's message reaches handlers and toasts.
      const errResponse = err.response;
      if (
        errResponse &&
        config.parseErrorBlobs !== false &&
        typeof Blob !== 'undefined' &&
        errResponse.data instanceof Blob
      ) {
        errResponse.data = await readBlobData(errResponse.data);
      }

      if (config.errorHandler) {
        try {
          const handled = (await config.errorHandler(err)) as AxiosResponse<T>;
          applyStateReset(stateUpdater, 'success');
          return handled;
        } catch {
          // Fall through to throwing RequestError
        }
      }
      applyStateReset(stateUpdater, 'error');

      const status = errResponse?.status ?? null;
      const sentAuth =
        status === 401 ?
          readHeader(err.config?.headers, 'Authorization')
        : null;
      if (
        sentAuth !== null &&
        (config.shouldHandleUnauthorized?.(err) ?? true) &&
        !(await isStaleAuth(sentAuth))
      ) {
        emit('unauthorized', () => [err]);
        await runUnauthorized(rt, err);
      }

      emit('error', () => [
        {
          ...eventBase(),
          status,
          durationMs: Date.now() - meta.startedAt,
          error: err,
          isNetworkError: !errResponse && err.code !== 'ERR_CANCELED',
          pageTerminating: isPageTerminating()
        }
      ]);

      if (errorToast && effectiveToastHandler) {
        const errorMessage =
          customErrorToastMessage ??
          extractServerMessage(errResponse?.data) ??
          'An error occurred';
        effectiveToastHandler(
          sanitizeToastMessage(errorMessage),
          customErrorToastMessageType
        );
      }
      throw new RequestError(
        err.message || 'Request failed',
        err,
        errResponse ?? null,
        err.code ?? null
      );
    };

    const send = (): Promise<AxiosResponse<T>> =>
      executeRequest<T>({
        instance,
        requestConfig,
        config,
        retry,
        tokenManager,
        applyAccessToken,
        reapplyAuthHeader: () =>
          callerAuth ? undefined : attachAuthHeader(headers, config),
        shouldRetry: resolvedShouldRetry,
        retryDelay,
        onCancel,
        onRetry: (attempt, delayMs, error) =>
          emit('retry', () => [{ ...eventBase(), attempt, delayMs, error }]),
        onRefreshFail: (error) => {
          config.onRefreshFail?.(error);
          emit('refreshFail', () => [error]);
        }
      });

    // The leader of a write settles its automatic key exactly once.
    const sendAndSettle = (): Promise<AxiosResponse<T>> => {
      if (!idem || !prepared?.fingerprint) return send();
      const fingerprint = prepared.fingerprint;
      return send().then(
        (response) => {
          idem.settle(fingerprint);
          return response;
        },
        (err: unknown) => {
          idem.settle(fingerprint, err);
          throw err;
        }
      );
    };

    const run = async (): Promise<AxiosResponse<T>> => {
      try {
        if (!callerAuth) await attachAuthHeader(headers, config);
        emit('request', () => [eventBase()]);
        const response =
          idem && prepared?.flight ?
            await idem.run(prepared.flight, sendAndSettle, isCancellation)
          : await send();
        return handleSuccess(response);
      } catch (err) {
        return handleError(err);
      } finally {
        linked.release();
      }
    };

    if (shouldDedupe) {
      return deduper.register(cacheKey, run());
    }
    return run();
  };

  const request = <T = unknown, D = unknown>(
    options: RequestOptions<D, CMKey>,
    stateUpdater?: StateUpdater
  ): Promise<AxiosResponse<T>> =>
    requestInternal<T, D>(options, stateUpdater, {});

  const requestData = async <T = unknown, D = unknown>(
    options: DataRequestOptions<D, CMKey>,
    stateUpdater?: StateUpdater
  ): Promise<T> => {
    const { unwrap: own, ...rest } = options;
    const response = await requestInternal<unknown, D>(rest, stateUpdater, {});
    const unwrap =
      own === false ? undefined : (
        (own ?? requireRuntime(rest.configId ?? defaultConfigId).config.unwrap)
      );
    return (unwrap ? unwrap(response.data, response) : response.data) as T;
  };

  const upload = async <T = unknown>(
    url: string,
    formData: FormData,
    opts?: UploadOptions<CMKey>
  ): Promise<AxiosResponse<T>> => {
    const { headers, ...rest } = opts ?? {};
    return requestInternal<T, FormData>(
      {
        ...rest,
        method: 'POST',
        url,
        data: formData,
        customHeaders: headers
      },
      undefined,
      { defaultTimeout: UPLOAD_TIMEOUT_MS }
    );
  };

  const download = async <D = unknown>(
    options: DownloadOptions<D, CMKey>,
    stateUpdater?: StateUpdater
  ): Promise<DownloadResult> => {
    const {
      save,
      fileName,
      expectedType,
      wrongTypeMessage = 'The server returned an unexpected file type.',
      method = 'GET',
      ...rest
    } = options;
    const response = await requestInternal<Blob, D>(
      { ...rest, method, responseType: 'blob' },
      stateUpdater,
      { defaultTimeout: DOWNLOAD_TIMEOUT_MS }
    );

    const raw: unknown = response.data;
    const blob =
      typeof Blob !== 'undefined' && raw instanceof Blob ?
        raw
      : new Blob([raw as BlobPart], {
          type: String(response.headers?.['content-type'] ?? '')
        });
    if (blob.size === 0) {
      throw new RequestError(
        'The server returned an empty file.',
        undefined,
        response
      );
    }
    if (expectedType && blob.type) {
      const expected =
        Array.isArray(expectedType) ? expectedType : [expectedType];
      if (!expected.some((type) => blob.type.includes(type))) {
        // A JSON error body that arrived with a 200 would otherwise be saved
        // as a corrupt file.
        const body = await readBlobData(blob);
        throw new RequestError(
          extractServerMessage(body) ?? wrongTypeMessage,
          undefined,
          { ...response, data: body },
          'ERR_UNEXPECTED_FILE_TYPE'
        );
      }
    }

    const name =
      fileName ??
      parseContentDispositionFileName(
        response.headers?.['content-disposition']
      );
    if ((save ?? name !== null) && isBrowser) {
      saveBlobAsFile(blob, name ?? 'download');
    }
    return { blob, fileName: name, response: { ...response, data: blob } };
  };

  const cancelRequest = (controller?: AbortController | null): void => {
    if (controller) controller.abort();
  };

  const invalidate = (options?: InvalidateOptions<CMKey>): void => {
    if (!options) {
      cache.invalidate();
      deduper.clear();
      emit('invalidate', () => []);
      return;
    }
    const { configId, url, predicate } = options;
    const matchers: Array<(key: string) => boolean> = [];
    if (configId) {
      const fragment = `:${configId}:`;
      matchers.push((k) => k.includes(fragment));
    }
    if (url instanceof RegExp) {
      matchers.push((k) => url.test(k));
    } else if (typeof url === 'string') {
      matchers.push((k) => k.includes(`:${url}:`) || k.includes(`:${url}`));
    }
    if (predicate) matchers.push(predicate);
    const finalPredicate =
      matchers.length === 0 ?
        undefined
      : (k: string) => matchers.every((m) => m(k));
    cache.invalidate(finalPredicate);
    deduper.invalidate(finalPredicate);
    emit('invalidate', () => []);
  };

  const destroy = (): void => {
    cache.destroy();
    deduper.clear();
    runtimes.forEach((rt) => {
      rt.tokenManager.clear();
      rt.idempotency?.clear();
    });
    runtimes.clear();
    emitter.emit('destroy');
    emitter.clear();
  };

  const on = ((event: string, fn: EventHandler): (() => void) =>
    emitter.on(event, fn)) as AxlyClient<CMKey>['on'];

  const setAccessToken = (
    token: string | null,
    configId: CMKey = defaultConfigId
  ): void => {
    const { config, applyAccessToken } = requireRuntime(configId);
    if (config.tokenCallbacks?.setAccessToken) {
      config.tokenCallbacks.setAccessToken(token);
    } else if (config.multiToken) {
      config.accessToken = token;
    } else {
      config.token = token;
    }
    applyAccessToken(token);
  };

  const setRefreshToken = (
    token: string | null,
    configId: CMKey = defaultConfigId
  ): void => {
    const { config } = requireRuntime(configId);
    if (config.tokenCallbacks?.setRefreshToken) {
      config.tokenCallbacks.setRefreshToken(token);
    } else {
      config.refreshToken = token;
    }
  };

  const setDefaultHeader = (
    name: string,
    value: string | number | boolean,
    configId: CMKey = defaultConfigId
  ): void => {
    requireRuntime(configId).setDefaultHeader(name, value);
  };

  const clearDefaultHeader = (
    name: string,
    configId: CMKey = defaultConfigId
  ): void => {
    requireRuntime(configId).setDefaultHeader(name, null);
  };

  const getServerTimeOffset = (configId: CMKey = defaultConfigId): number =>
    requireRuntime(configId).clock?.offset ?? 0;

  const serverNow = (configId: CMKey = defaultConfigId): number =>
    Date.now() + getServerTimeOffset(configId);

  const getInstance = (configId: CMKey = defaultConfigId): AxiosInstance =>
    requireRuntime(configId).instance;

  return {
    request,
    requestData,
    upload,
    download,
    setAccessToken,
    setRefreshToken,
    setDefaultHeader,
    clearDefaultHeader,
    cancelRequest,
    invalidate,
    serverNow,
    getServerTimeOffset,
    getInstance,
    destroy,
    on
  };
};

export const createAxlyClient = createClient as CreateAxlyClient;

/** Same as `createAxlyClient`, with toasts disabled (server-side use). */
export const createAxlyNodeClient = (<CM extends Record<string, AxlyConfig>>(
  configInput: CM | AxlyConfig,
  clientOptions?: AxlyClientOptions<keyof CM & string>
): AxlyClient<keyof CM & string> => {
  const configs = normalizeConfigs<CM>(configInput);
  const nodeConfigs: CM = Object.fromEntries(
    Object.entries(configs).map(([k, v]) => [
      k,
      { ...(v as AxlyConfig), toastHandler: undefined }
    ])
  ) as unknown as CM;
  return createClient<CM>(nodeConfigs, clientOptions);
}) as CreateAxlyClient;

// The React-free entry point exposes the helpers too.
export * from './utils/index.js';
export * from './utils/errors.js';
export type * from './types/index.js';
