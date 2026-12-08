import type {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  CreateAxiosDefaults,
  InternalAxiosRequestConfig
} from 'axios';

// Every request axly sends carries this on its axios config, so interceptors,
// `errorHandler`, `err.config` and `response.config` can read the timing and
// identity of the call without stamping it themselves.
export interface AxlyRequestMeta {
  configId: string;
  /** `Date.now()` when axly started the request (before the first attempt). */
  startedAt: number;
  /** Zero-based attempt number of the try currently on the wire. */
  attempt: number;
  /** The `Idempotency-Key` sent with this request, when there is one. */
  idempotencyKey?: string;
  /** The request's `context` option — app-level flags for interceptors, adapters and `errorHandler`. Never sent. */
  context?: RequestContext;
}

/** App-level per-request data that rides on `config.axlyMeta.context` and never reaches the wire. */
export type RequestContext = Record<string, unknown>;

declare module 'axios' {
  interface AxiosRequestConfig {
    axlyMeta?: AxlyRequestMeta;
  }
}

export type CustomToastMessageType =
  'success' | 'error' | 'warning' | 'info' | 'custom' | string;

export type ToastOptions =
  | Record<string, string | number | boolean | undefined>
  | string
  | number
  | undefined;

export type ToastHandler = (
  message: string,
  type?: CustomToastMessageType,
  options?: ToastOptions
) => void;

export type MaybePromise<T> = T | Promise<T>;

export interface TokenCallbacks {
  /** Read on every request (in both single- and multi-token mode), so the header always carries the current token. */
  getAccessToken?: () => MaybePromise<string | null | undefined>;
  setAccessToken?: (token: string | null) => void;
  getRefreshToken?: () => string | null | undefined;
  setRefreshToken?: (token: string | null) => void;
}

export interface RefreshTokens {
  accessToken: string;
  refreshToken: string;
}

export type EventHandler = (...args: unknown[]) => void;

export type RequestStatus = 'idle' | 'loading' | 'success' | 'error';

export type ShouldRetry = (error: AxiosError, attempt: number) => boolean;

/** Delay in ms before retry number `attempt` (zero-based). */
export type RetryDelay =
  number | ((attempt: number, error: AxiosError) => number);

export interface CacheOptions {
  ttl?: number;
  /** Additional window (in ms) during which a stale cached response is served while a background refresh runs. */
  staleWhileRevalidate?: number;
  /** Extra cache-key segment, e.g. a row's `updatedAt`: a new value misses the old entry. */
  key?: string;
}

export interface TimeoutContext {
  configId: string;
  method: string;
  url: string;
  responseType: AxiosRequestConfig['responseType'];
  data: unknown;
}

/** A fixed timeout, or a policy that picks one per request (`undefined` falls back to the default). */
export type TimeoutPolicy =
  number | ((ctx: TimeoutContext) => number | undefined);

export type HeaderValue = string | number | boolean | null | undefined;

/** Static headers, or a function read on every request (null/undefined values are skipped). */
export type DynamicHeaders =
  Record<string, string> | (() => Record<string, HeaderValue>);

export interface IdempotencyStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface IdempotencyOptions {
  /** Header the key is sent in. Default `'Idempotency-Key'`. */
  header?: string;
  /** Methods that get a key. Default `['POST', 'PUT', 'PATCH', 'DELETE']`. */
  methods?: string[];
  /** Answer an identical write that is still on the wire from the first one instead of sending it again. Default `true`. */
  coalesce?: boolean;
  /** Where keys of unsettled writes survive a reload. Default `localStorage` in browsers; `null` keeps them in memory. */
  storage?: IdempotencyStorage | null;
  /** Storage entry name. Default `'axly.idempotency.<configId>'`. */
  storageKey?: string;
  /** How long a kept key stays reusable (match the server's claim TTL). Default 24h. */
  maxAge?: number;
  /** Most keys kept in storage. Default 50. */
  maxStored?: number;
  /** Server `code`s (in the 409 body) meaning "the first attempt is still running". Default `['IDEMPOTENT_REQUEST_IN_PROGRESS']`. */
  inProgressCodes?: string[];
  /** Key generator. Default `crypto.randomUUID()` with a fallback. */
  generateKey?: () => string;
}

export type InterceptorConfig = InternalAxiosRequestConfig | AxiosRequestConfig;

export interface AxlyConfig {
  multiToken?: boolean;
  token?: string | null;
  accessToken?: string | null;
  refreshToken?: string | null;
  refreshEndpoint?: string;
  baseURL: string;
  /** Auth scheme prefix in the Authorization header. Default `'Bearer'`. Pass `null` or `''` to send the token raw. */
  authScheme?: string | null;
  /** Extra axios defaults for this config's instance (adapter, `paramsSerializer`, `xsrfCookieName`, …). */
  axiosConfig?: Omit<CreateAxiosDefaults, 'baseURL'>;
  /** Send cookies cross-origin. */
  withCredentials?: boolean;
  /** Headers added to every request; per-request `customHeaders` win. */
  headers?: DynamicHeaders;
  /** Default timeout in ms, or a per-request policy. An explicit per-request `timeout` always wins. Default 100s (uploads 120s). */
  timeout?: TimeoutPolicy;
  requestInterceptors?: Array<
    (config: InternalAxiosRequestConfig) => MaybePromise<InterceptorConfig>
  >;
  responseInterceptors?: Array<
    (response: AxiosResponse) => MaybePromise<AxiosResponse>
  >;
  errorHandler?: (err: AxiosError) => MaybePromise<AxiosResponse>;
  /**
   * Called for a final 401 on a request that carried an `Authorization` header
   * (a login form's wrong password does not). Awaited before the request
   * rejects; concurrent 401s share one call.
   */
  onUnauthorized?: (err: AxiosError) => MaybePromise<void>;
  /** Narrow which 401s reach `onUnauthorized` (e.g. skip session-neutral endpoints). */
  shouldHandleUnauthorized?: (err: AxiosError) => boolean;
  toastHandler?: ToastHandler;
  tokenCallbacks?: TokenCallbacks;
  refreshTimeout?: number;
  onRefresh?: (tokens: RefreshTokens) => void;
  onRefreshFail?: (err: Error) => void;
  dedupeRequests?: boolean;
  /** Predicate that decides whether to retry a given error. Default: network errors + 5xx + 408 + 429. */
  shouldRetry?: ShouldRetry;
  /** Backoff between retries. Default exponential with jitter; a `Retry-After` header is honoured. */
  retryDelay?: RetryDelay;
  /** Automatic idempotency keys + in-flight coalescing for writes. */
  idempotency?: boolean | IdempotencyOptions;
  /** Read JSON/text error bodies of `responseType: 'blob'` requests back into objects so messages are readable. Default `true`. */
  parseErrorBlobs?: boolean;
  /** Learn the server-clock offset from `Date` response headers (`client.serverNow()`). Default `false`. */
  trackServerTime?: boolean;
  /**
   * Skip `onUnauthorized` for a 401 whose `Authorization` no longer matches the
   * current token (signed out, or signed in again while the request was in
   * flight) — that 401 belongs to a session that is already gone. Default `true`.
   */
  ignoreStaleUnauthorized?: boolean;
  /**
   * Turns a response body into what `requestData` resolves with — e.g.
   * `(body) => body.data` for a `{ data, message }` envelope. Default: the body.
   */
  unwrap?: Unwrap;
}

/** Picks the payload out of a response body for `requestData`. */
export type Unwrap = (body: unknown, response: AxiosResponse) => unknown;

export type ContentType =
  | 'text/html'
  | 'text/plain'
  | 'multipart/form-data'
  | 'application/json'
  | 'application/x-www-form-urlencoded'
  | 'application/octet-stream'
  | string;

export interface RequestOptions<D = unknown, C extends string = 'default'> {
  method: AxiosRequestConfig['method'];
  data?: D;
  url: string;
  contentType?: ContentType;
  customHeaders?: Record<string, string>;
  responseType?: AxiosRequestConfig['responseType'];
  params?: Record<string, unknown>;
  baseURL?: string;
  toastHandler?: ToastHandler;
  successToast?: boolean;
  errorToast?: boolean;
  customToastMessage?: string;
  customToastMessageType?: CustomToastMessageType;
  customErrorToastMessage?: string;
  customErrorToastMessageType?: CustomToastMessageType;
  onUploadProgress?: (progress: number) => void;
  onDownloadProgress?: (progress: number) => void;
  timeout?: number;
  retry?: number;
  /** Per-request override of the backoff between retries. */
  retryDelay?: RetryDelay;
  cancelable?: boolean;
  onCancel?: () => void;
  /** External abort signal (e.g. TanStack Query's `signal`). */
  signal?: AbortSignal;
  configId?: C;
  dedupe?: boolean;
  cache?: boolean | CacheOptions;
  /** Per-request override of the retry predicate. Takes precedence over the config-level `shouldRetry`. */
  shouldRetry?: ShouldRetry;
  /** Send cookies cross-origin for this request. */
  withCredentials?: boolean;
  /** A caller-owned idempotency key (kept as-is), or `false` to skip automatic idempotency for this request. */
  idempotencyKey?: string | false;
  /** Per-request flags for interceptors/adapters/`errorHandler` (read from `config.axlyMeta.context`) — instead of marker headers that must be stripped. */
  context?: RequestContext;
  /** Raw axios options merged last — the escape hatch for anything axly does not model. */
  axiosOptions?: Omit<AxiosRequestConfig, 'method' | 'url' | 'data'>;
}

export interface DataRequestOptions<
  D = unknown,
  C extends string = 'default'
> extends RequestOptions<D, C> {
  /** Per-request override of the config's `unwrap`; `false` resolves with the raw body. */
  unwrap?: Unwrap | false;
}

export type StateData = {
  isLoading: boolean;
  status: RequestStatus;
  uploadProgress: number;
  downloadProgress: number;
  abortController?: AbortController | null;
};

export interface StateUpdater {
  (update: Partial<StateData> | ((prev: StateData) => StateData)): void;
  /** When `false`, upload progress is not tracked for this updater. */
  readonly trackUploadProgress?: boolean;
  /** When `false`, download progress is not tracked for this updater. */
  readonly trackDownloadProgress?: boolean;
}

export interface UploadOptions<C extends string = 'default'> {
  headers?: Record<string, string>;
  timeout?: number;
  onUploadProgress?: (percent: number) => void;
  onDownloadProgress?: (percent: number) => void;
  baseURL?: string;
  cancelable?: boolean;
  onCancel?: () => void;
  signal?: AbortSignal;
  configId?: C;
  retry?: number;
  shouldRetry?: ShouldRetry;
  idempotencyKey?: string | false;
  context?: RequestContext;
  toastHandler?: ToastHandler;
  successToast?: boolean;
  errorToast?: boolean;
  customToastMessage?: string;
  customToastMessageType?: CustomToastMessageType;
  customErrorToastMessage?: string;
  customErrorToastMessageType?: CustomToastMessageType;
}

export interface DownloadOptions<
  D = unknown,
  C extends string = 'default'
> extends Omit<RequestOptions<D, C>, 'responseType' | 'method'> {
  method?: AxiosRequestConfig['method'];
  /** Save the file in the browser. Default `true` when `fileName` is given or the server sends a `Content-Disposition` name. */
  save?: boolean;
  /** File name; defaults to the server's `Content-Disposition` name. */
  fileName?: string;
  /** Expected MIME type(s); a different type is read as an error body and thrown. */
  expectedType?: string | string[];
  /** Thrown when the server answers with a different type and no readable message. */
  wrongTypeMessage?: string;
}

export interface DownloadResult {
  blob: Blob;
  fileName: string | null;
  response: AxiosResponse<Blob>;
}

export interface InvalidateOptions<C extends string = 'default'> {
  configId?: C;
  url?: string | RegExp;
  predicate?: (key: string) => boolean;
}

interface AxlyEventBase {
  configId: string;
  method: string;
  url: string;
  config: AxiosRequestConfig;
}

export type AxlyRequestEvent = AxlyEventBase;

export interface AxlyResponseEvent extends AxlyEventBase {
  status: number;
  durationMs: number;
  response: AxiosResponse;
}

export interface AxlyErrorEvent extends AxlyEventBase {
  status: number | null;
  durationMs: number;
  error: unknown;
  /** No response at all (offline, DNS, CORS, timeout) and not a cancellation. */
  isNetworkError: boolean;
  /** The document was being unloaded — the failure says nothing about the network. */
  pageTerminating: boolean;
}

export interface AxlyRetryEvent extends AxlyEventBase {
  attempt: number;
  delayMs: number;
  error: AxiosError;
}

export interface AxlyEventMap {
  request: [AxlyRequestEvent];
  response: [AxlyResponseEvent];
  error: [AxlyErrorEvent];
  retry: [AxlyRetryEvent];
  refresh: [RefreshTokens];
  refreshFail: [Error];
  unauthorized: [AxiosError];
  invalidate: [];
  destroy: [];
}

export interface AxlyClientOptions<C extends string = string> {
  /** Config used when a request names none. Default `'default'`, else the first config. */
  defaultConfigId?: C;
  /** Most cached responses kept (least-recently-used are dropped). Default 500. */
  cacheMaxEntries?: number;
}

export interface AxlyClient<C extends string = 'default'> {
  request<T = unknown, D = unknown>(
    options: RequestOptions<D, C>,
    stateUpdater?: StateUpdater
  ): Promise<AxiosResponse<T>>;
  /** Like `request`, but resolves with the (unwrapped) body instead of the response. */
  requestData<T = unknown, D = unknown>(
    options: DataRequestOptions<D, C>,
    stateUpdater?: StateUpdater
  ): Promise<T>;
  upload<T = unknown>(
    url: string,
    formData: FormData,
    opts?: UploadOptions<C>
  ): Promise<AxiosResponse<T>>;
  /** Fetch a file as a Blob, validating it and (in browsers) saving it. */
  download<D = unknown>(
    options: DownloadOptions<D, C>,
    stateUpdater?: StateUpdater
  ): Promise<DownloadResult>;
  setAccessToken(token: string | null, configId?: C): void;
  setRefreshToken(token: string | null, configId?: C): void;
  setDefaultHeader(
    name: string,
    value: string | number | boolean,
    configId?: C
  ): void;
  clearDefaultHeader(name: string, configId?: C): void;
  cancelRequest(controller?: AbortController | null): void;
  invalidate(options?: InvalidateOptions<C>): void;
  /** The server's current time (epoch ms), when `trackServerTime` is on; the device time otherwise. */
  serverNow(configId?: C): number;
  /** `server - device` clock offset in ms (0 until a sample was taken). */
  getServerTimeOffset(configId?: C): number;
  /** The underlying axios instance of a config. */
  getInstance(configId?: C): AxiosInstance;
  destroy(): void;
  on<E extends keyof AxlyEventMap>(
    event: E,
    handler: (...args: AxlyEventMap[E]) => void
  ): () => void;
  on(event: string, handler: (...args: unknown[]) => void): () => void;
}

/** The shape of `client.request` / `useAxly().request` — for helpers that take a request function. */
export type AxlyRequestFn<C extends string = 'default'> = <
  T = unknown,
  D = unknown
>(
  options: RequestOptions<D, C>
) => Promise<AxiosResponse<T>>;

/** The shape of `client.requestData` / `useAxly().requestData`. */
export type AxlyRequestDataFn<C extends string = 'default'> = <
  T = unknown,
  D = unknown
>(
  options: DataRequestOptions<D, C>
) => Promise<T>;

export interface AxlyQueryOptions<
  T = unknown,
  D = unknown,
  C extends string = 'default'
> {
  client: AxlyClient<C>;
  request: RequestOptions<D, C>;
  enabled?: boolean;
  refetchOnMount?: boolean;
  refetchInterval?: number | false;
  onSuccess?: (data: AxiosResponse<T>) => void;
  onError?: (error: Error) => void;
}

export interface AxlyQueryResult<T = unknown> {
  data: AxiosResponse<T> | null;
  error: Error | null;
  status: RequestStatus;
  isLoading: boolean;
  isFetching: boolean;
  refetch: () => Promise<void>;
}

export interface AxlyMutationOptions<
  T = unknown,
  C extends string = 'default'
> {
  client: AxlyClient<C>;
  onSuccess?: (data: AxiosResponse<T>) => void;
  onError?: (error: Error) => void;
  onSettled?: (data: AxiosResponse<T> | null, error: Error | null) => void;
}

export interface AxlyMutationResult<
  T = unknown,
  D = unknown,
  C extends string = 'default'
> {
  mutate: (options: RequestOptions<D, C>) => void;
  mutateAsync: (options: RequestOptions<D, C>) => Promise<AxiosResponse<T>>;
  isPending: boolean;
  data: AxiosResponse<T> | null;
  error: Error | null;
  status: RequestStatus;
  reset: () => void;
}
