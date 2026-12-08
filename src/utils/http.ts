import { CancelledError, RequestError } from './errors.js';

interface ErrorLike {
  response?: { status?: unknown; data?: unknown } | null;
  code?: unknown;
  isAxiosError?: unknown;
  message?: unknown;
}

const asErrorLike = (error: unknown): ErrorLike | null =>
  typeof error === 'object' && error !== null ? (error as ErrorLike) : null;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null;

/** HTTP status of a failed request (`AxiosError` or `RequestError`), if the server answered. */
export const getErrorStatus = (error: unknown): number | undefined => {
  const status = asErrorLike(error)?.response?.status;
  return typeof status === 'number' ? status : undefined;
};

/** Body the server answered a failed request with. */
export const getErrorData = (error: unknown): unknown =>
  asErrorLike(error)?.response?.data;

/** The server's machine-readable `code` from the error body (e.g. `'SUBSCRIPTION_EXPIRED'`). */
export const getServerErrorCode = (error: unknown): string | undefined => {
  const data = getErrorData(error);
  if (!isRecord(data)) return undefined;
  const code =
    data['code'] ??
    (isRecord(data['error']) ? data['error']['code'] : undefined);
  return typeof code === 'string' ? code : undefined;
};

export const isCancelledError = (error: unknown): boolean => {
  if (error instanceof CancelledError) return true;
  const e = asErrorLike(error);
  if (!e) return false;
  if (e.code === 'ERR_CANCELED') return true;
  return (error as { name?: unknown }).name === 'CanceledError';
};

/**
 * True for an HTTP attempt that got NO response — offline, DNS, CORS, a dead
 * socket, a timeout. Handles both a raw `AxiosError` (`response` undefined) and
 * axly's `RequestError` (`response: null`). Cancellations are excluded.
 */
export const isNetworkError = (error: unknown): boolean => {
  if (error instanceof RequestError) return error.isNetworkError;
  const e = asErrorLike(error);
  if (!e || e.isAxiosError !== true) return false;
  return !e.response && !isCancelledError(error);
};

const TIMEOUT_CODES = new Set(['ECONNABORTED', 'ETIMEDOUT']);

export const isTimeoutError = (error: unknown): boolean => {
  const code = asErrorLike(error)?.code;
  return typeof code === 'string' && TIMEOUT_CODES.has(code);
};

export const DEFAULT_STATUS_MESSAGES: Readonly<Record<number, string>> = {
  400: 'The request was rejected. Please check the details and try again.',
  401: 'Your session has expired. Please sign in again.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested record no longer exists.',
  408: 'The request took too long. Please try again.',
  409: 'This record was changed elsewhere. Refresh the page and try again.',
  413: 'The file is too large to be accepted.',
  422: 'The request was rejected. Please check the details and try again.',
  429: 'Too many requests. Please wait a moment and try again.'
};

export const SERVER_ERROR_MESSAGE =
  'The server could not complete the request. Please try again.';
export const NETWORK_ERROR_MESSAGE =
  'Could not reach the server. Check your connection and try again.';

const MAX_TEXT_MESSAGE = 300;

const firstString = (value: unknown): string | undefined => {
  if (typeof value === 'string') return value || undefined;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found =
        typeof item === 'string' ? item
        : isRecord(item) && typeof item['message'] === 'string' ?
          item['message']
        : undefined;
      if (found) return found;
    }
  }
  return undefined;
};

/**
 * The best human-readable line in an error body. Understands the common API
 * envelopes: `{ message }`, `{ error: string }`, `{ error: { message, issues,
 * fieldErrors } }`, `{ errors: [...] }`, `{ detail }` and plain-text bodies (an
 * HTML error page is never returned).
 */
export const extractServerMessage = (data: unknown): string | undefined => {
  if (typeof data === 'string') {
    const text = data.trim();
    if (!text || text.startsWith('<')) return undefined;
    // A JSON body delivered as text (`responseType: 'text' | 'blob'` in Node).
    if (text.startsWith('{') || text.startsWith('[')) {
      try {
        const parsed = JSON.parse(text) as unknown;
        if (typeof parsed === 'object' && parsed !== null) {
          return extractServerMessage(parsed);
        }
      } catch {
        // not JSON after all — use the raw text
      }
    }
    return text.slice(0, MAX_TEXT_MESSAGE);
  }
  if (!isRecord(data)) return undefined;
  const inner = data['error'];
  if (isRecord(inner)) {
    const fieldErrors = inner['fieldErrors'];
    if (isRecord(fieldErrors)) {
      for (const messages of Object.values(fieldErrors)) {
        const found = firstString(messages);
        if (found) return found;
      }
    }
    const found = firstString(inner['issues']) ?? firstString(inner['message']);
    if (found) return found;
  }
  return (
    firstString(inner) ??
    firstString(data['errors']) ??
    firstString(data['message']) ??
    firstString(data['detail'])
  );
};

export interface ErrorMessageOptions {
  /** Messages per status for errors whose body carries none. `false` disables them. */
  statusMessages?: Readonly<Record<number, string>> | false;
  /** Shown for a request that got no response. */
  networkMessage?: string;
  /** Shown for a 5xx without a message. */
  serverMessage?: string;
  /** Custom body → message extractor; falls back to `extractServerMessage`. */
  extract?: (data: unknown) => string | undefined;
}

/**
 * The single best line for a toast: the server's own message, else what the
 * status means, else (for errors that never reached a server) the error's own
 * message, else `fallback`. Axios's "Request failed with status code 403" is
 * never returned — the caller's fallback is worth more.
 */
export const getErrorMessage = (
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
  options: ErrorMessageOptions = {}
): string => {
  const data = getErrorData(error);
  const fromBody =
    data === undefined ? undefined : (
      (options.extract?.(data) ?? extractServerMessage(data))
    );
  if (fromBody) return fromBody;

  const status = getErrorStatus(error);
  if (status !== undefined) {
    const statusMessages =
      options.statusMessages === false ?
        undefined
      : (options.statusMessages ?? DEFAULT_STATUS_MESSAGES);
    return (
      statusMessages?.[status] ??
      (status >= 500 ?
        (options.serverMessage ?? SERVER_ERROR_MESSAGE)
      : fallback)
    );
  }
  if (isNetworkError(error)) {
    return options.networkMessage ?? NETWORK_ERROR_MESSAGE;
  }
  if (isCancelledError(error)) return fallback;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
};

/** Reads a Blob error body (from `responseType: 'blob'`) back into JSON or text. */
export const readBlobData = async (data: unknown): Promise<unknown> => {
  if (typeof Blob === 'undefined' || !(data instanceof Blob)) return data;
  const text = (await data.text().catch(() => '')).trim();
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
};

/** `getErrorMessage` for errors whose body may still be a Blob. */
export const getErrorMessageAsync = async (
  error: unknown,
  fallback?: string,
  options?: ErrorMessageOptions
): Promise<string> => {
  const data = getErrorData(error);
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    const parsed = await readBlobData(data);
    const fromBody =
      parsed === undefined ? undefined : (
        (options?.extract?.(parsed) ?? extractServerMessage(parsed))
      );
    if (fromBody) return fromBody;
  }
  return getErrorMessage(error, fallback, options);
};

export interface FieldErrorOptions {
  /** Joins a path (`['items', 0, 'qty']`) into a field name. Default `items[0].qty`. */
  formatPath?: (path: ReadonlyArray<string | number>) => string;
  /** Custom body → field errors extractor, tried before the built-in envelopes. */
  extract?: (data: unknown) => Record<string, string> | undefined;
}

const defaultFormatPath = (path: ReadonlyArray<string | number>): string =>
  path.reduce<string>(
    (name, segment) =>
      typeof segment === 'number' || /^\d+$/.test(segment) ?
        `${name}[${segment}]`
      : name ? `${name}.${segment}`
      : segment,
    ''
  );

const toPath = (value: unknown): Array<string | number> | null => {
  if (Array.isArray(value)) {
    const path = value.filter(
      (s): s is string | number =>
        typeof s === 'string' || typeof s === 'number'
    );
    return path.length ? path : null;
  }
  if (typeof value === 'string' && value) return [value];
  return null;
};

// `[{ path | field | param | loc, message | msg }]` — Zod issues,
// express-validator, FastAPI and most hand-rolled validators.
const collectIssues = (
  issues: unknown,
  formatPath: (path: ReadonlyArray<string | number>) => string,
  into: Record<string, string>
): void => {
  if (!Array.isArray(issues)) return;
  for (const issue of issues) {
    if (!isRecord(issue)) continue;
    const path = toPath(
      issue['path'] ?? issue['field'] ?? issue['param'] ?? issue['loc']
    );
    const message = firstString(issue['message'] ?? issue['msg']);
    if (!path || !message) continue;
    // The first message per field wins — later ones usually refine it.
    into[formatPath(path)] ??= message;
  }
};

// `{ field: string | string[] }` — Zod's `flatten().fieldErrors`, Laravel, Rails.
const collectFieldMap = (map: unknown, into: Record<string, string>): void => {
  if (!isRecord(map) || Array.isArray(map)) return;
  for (const [name, messages] of Object.entries(map)) {
    const message = firstString(messages);
    if (message) into[name] ??= message;
  }
};

/**
 * Per-field messages from a validation error, keyed by form field name
 * (`orderItems[0].quantity`), ready to hand to a form library. Understands
 * `issues` / `errors` arrays with paths and `fieldErrors` / `errors` maps, at
 * the top level or under `error`. Path-carrying issues win over flattened maps.
 */
export const getFieldErrors = <TField extends string = string>(
  error: unknown,
  options: FieldErrorOptions = {}
): Partial<Record<TField, string>> => {
  const data = getErrorData(error);
  const custom = data === undefined ? undefined : options.extract?.(data);
  if (custom) return custom as Partial<Record<TField, string>>;
  if (!isRecord(data)) return {};
  const formatPath = options.formatPath ?? defaultFormatPath;
  const inner = isRecord(data['error']) ? data['error'] : undefined;
  const fields: Record<string, string> = {};
  for (const source of [inner, data]) {
    if (!source) continue;
    collectIssues(source['issues'], formatPath, fields);
    collectIssues(source['errors'], formatPath, fields);
  }
  if (Object.keys(fields).length === 0) {
    for (const source of [inner, data]) {
      if (!source) continue;
      collectFieldMap(source['fieldErrors'], fields);
      collectFieldMap(source['errors'], fields);
    }
  }
  return fields as Partial<Record<TField, string>>;
};
