# Axly

<div align="center">

[![npm version](https://img.shields.io/npm/v/axly.svg)](https://www.npmjs.com/package/axly)
[![npm downloads](https://img.shields.io/npm/dm/axly.svg)](https://www.npmjs.com/package/axly)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/node/v/axly.svg)](https://nodejs.org/)

</div>

Axly is an HTTP client built on top of [Axios](https://axios-http.com/) for browsers, React and Node.js. One client gives you token handling with automatic refresh, retries with backoff, request deduplication, response caching with stale-while-revalidate, automatic idempotency keys for writes, upload/download progress, file downloads, cancellation, toast notifications, typed events, readable error messages, and React hooks — across one or many API configurations.

---

## 📋 Table of Contents

- [Features](#-features)
- [Installation](#-installation)
- [Entry Points](#-entry-points)
- [Quick Start](#-quick-start)
- [Core Concepts](#-core-concepts)
  - [Single Configuration](#single-configuration)
  - [Multiple Configurations](#multiple-configurations)
  - [Client Options](#client-options)
  - [Request Lifecycle](#request-lifecycle)
- [API Reference](#-api-reference)
  - [createAxlyClient](#createaxlyclient)
  - [AxlyConfig](#axlyconfig)
  - [createAxlyNodeClient](#createaxlynodeclient)
  - [client.request](#clientrequest)
  - [RequestOptions](#requestoptions)
  - [client.requestData](#clientrequestdata)
  - [client.upload](#clientupload)
  - [client.download](#clientdownload)
  - [Token & Header Methods](#token--header-methods)
  - [client.invalidate](#clientinvalidate)
  - [client.on (Events)](#clienton-events)
  - [Other Client Methods](#other-client-methods)
  - [useAxly](#useaxly)
  - [useAxlyQuery](#useaxlyquery)
  - [useAxlyMutation](#useaxlymutation)
  - [useIdempotencyKey](#useidempotencykey)
  - [Error Classes](#error-classes)
  - [Utilities](#utilities)
- [Usage Guides](#-usage-guides)
  - [Basic Requests](#basic-requests)
  - [Query Params, Headers & Content Types](#query-params-headers--content-types)
  - [requestData & Response Unwrapping](#requestdata--response-unwrapping)
  - [Authentication (Single Token)](#authentication-single-token)
  - [Access + Refresh Tokens](#access--refresh-tokens)
  - [Token Callbacks](#token-callbacks)
  - [Custom Auth Scheme](#custom-auth-scheme)
  - [Handling 401s (onUnauthorized)](#handling-401s-onunauthorized)
  - [Dynamic Headers](#dynamic-headers)
  - [Cookies & withCredentials](#cookies--withcredentials)
  - [Timeouts & Timeout Policies](#timeouts--timeout-policies)
  - [Retry Logic](#retry-logic)
  - [Request Deduplication](#request-deduplication)
  - [Response Caching](#response-caching)
  - [Progress Tracking](#progress-tracking)
  - [File Upload](#file-upload)
  - [File Download](#file-download)
  - [Opening a File in a New Tab](#opening-a-file-in-a-new-tab)
  - [Request Cancellation](#request-cancellation)
  - [External Abort Signals (TanStack Query)](#external-abort-signals-tanstack-query)
  - [Toast Notifications](#toast-notifications)
  - [Error Handling](#error-handling)
  - [Readable Error Messages](#readable-error-messages)
  - [Form Field Errors](#form-field-errors)
  - [Global errorHandler](#global-errorhandler)
  - [Interceptors](#interceptors)
  - [Per-Request Context](#per-request-context)
  - [Request Metadata (axlyMeta)](#request-metadata-axlymeta)
  - [Automatic Idempotency](#automatic-idempotency)
  - [Caller-Owned Idempotency Keys](#caller-owned-idempotency-keys)
  - [Form-Owned Keys with useIdempotencyKey](#form-owned-keys-with-useidempotencykey)
  - [Client Events & Logging](#client-events--logging)
  - [Page Teardown Detection](#page-teardown-detection)
  - [Chunked Batches (Imports & Sync)](#chunked-batches-imports--sync)
  - [Server Clock](#server-clock)
  - [Raw Axios Access](#raw-axios-access)
  - [Node.js Usage](#nodejs-usage)
  - [Full Example: Production App Client](#full-example-production-app-client)
- [TypeScript](#-typescript)
- [Migrating from v2 to v3](#-migrating-from-v2-to-v3)
- [Best Practices](#-best-practices)
- [Development](#-development)
- [Contributing](#-contributing)
- [License](#-license)

---

## ✨ Features

- **🔐 Token Management** — Single token or access + refresh tokens, sync or async token getters, custom auth schemes
- **🔄 Automatic Token Refresh** — On a `401`, one shared refresh call, then the request is replayed with the new token
- **🚪 `onUnauthorized`** — One callback for a real session expiry (never for a wrong-password `401` or a stale token)
- **🔁 Smart Retries** — Exponential backoff with jitter, `Retry-After` support, custom predicates and delays
- **🧷 Automatic Idempotency** — `Idempotency-Key` headers for writes, kept across lost responses and reloads, with in-flight coalescing
- **📊 Progress Tracking** — Upload and download progress, throttled to whole-percent changes
- **📥 File Downloads** — Blob download with type validation, `Content-Disposition` file names and browser save
- **🧠 Request Deduplication** — Identical concurrent `GET`s share one network call
- **💾 Response Caching** — TTL, stale-while-revalidate, custom cache keys, LRU limit, targeted invalidation
- **⏱ Timeout Policies** — Separate defaults for reads, writes and file transfers
- **🛑 Cancellation** — `cancelable` requests, external `AbortSignal`s, cancellable retry waits
- **🔔 Toasts** — Plug in any toast library; success and error toasts with server messages (browser only)
- **🧯 Error Helpers** — `getErrorMessage`, `getFieldErrors`, `isNetworkError` and more for real-world API envelopes
- **📡 Typed Events** — `request`, `response`, `error`, `retry`, `refresh`, `unauthorized`… for logging and metrics
- **🎛 Multiple Configurations** — Several APIs in one client with typed `configId`s
- **⚛️ React Hooks** — `useAxly`, `useAxlyQuery`, `useAxlyMutation`, `useIdempotencyKey`
- **⚡ Render-Efficient** — `useAxly` re-renders only for the state fields a component reads
- **📦 `requestData` + `unwrap`** — Resolve straight to the payload of a `{ data, message }` envelope
- **🧱 Chunked Batches** — `runInChunks` for bulk imports: per-chunk retry, stop signal, circuit breaker, progress
- **🕒 Server Clock** — Learn the server-time offset from `Date` headers
- **🖥 Node.js Ready** — React-free `axly/client` entry and `createAxlyNodeClient`
- **📘 TypeScript First** — Strict types, generics for request and response bodies

---

## 📦 Installation

```bash
npm install axly
# or
yarn add axly
# or
pnpm add axly
# or
bun add axly
```

### Requirements

- **Node.js 18 or newer** (`engines.node: ">=18"`).
- Axly is **ESM-only** (`"type": "module"`, ESM builds only). Use `import`, not `require`.
- `axios` (`^1.22.0`) is installed automatically as a dependency.
- `react` (`^19.3.1`) is an **optional** peer dependency, needed only for the hooks.
- Type definitions ship with the package, so no `@types/axly` is needed.

---

## 🧭 Entry Points

| Import path   | Contains                                                                              | Needs React? |
| ------------- | ------------------------------------------------------------------------------------- | ------------ |
| `axly`        | Everything: clients, hooks, types, error classes, utilities                           | Yes          |
| `axly/client` | `createAxlyClient`, `createAxlyNodeClient`, error classes, utilities, types           | No           |
| `axly/react`  | `useAxly` (default and named), `useAxlyQuery`, `useAxlyMutation`, `useIdempotencyKey` | Yes          |

> The root `axly` entry re-exports the React hooks, so it imports `react` at load time. In a project **without React** (Node.js scripts, servers, workers), import from `axly/client`. Type-only imports (`import type { ... } from 'axly'`) are always safe because they are erased at compile time.

```typescript
// React app
import { createAxlyClient, useAxlyQuery, getErrorMessage } from 'axly';

// Node.js / no React
import { createAxlyNodeClient, getErrorMessage } from 'axly/client';

// Only the hooks
import useAxly, { useAxlyQuery, useAxlyMutation } from 'axly/react';
```

---

## 🚀 Quick Start

### 1. Create a client

```typescript
// apiClient.ts
import { createAxlyClient } from 'axly';
import { toast } from 'sonner';

export const apiClient = createAxlyClient({
  baseURL: 'https://api.example.com',
  token: localStorage.getItem('authToken'),
  toastHandler: (message, type) =>
    type === 'error' ? toast.error(message) : toast.success(message)
});
```

### 2. Fetch data with `useAxlyQuery`

```tsx
import { useAxlyQuery } from 'axly';
import { apiClient } from './apiClient';

interface User {
  id: number;
  name: string;
  email: string;
}

export function UserList() {
  const { data, isLoading, error, refetch } = useAxlyQuery<User[]>({
    client: apiClient,
    request: { method: 'GET', url: '/users' }
  });

  if (isLoading && !data) return <p>Loading…</p>;
  if (error) return <p>Error: {error.message}</p>;

  return (
    <>
      <button onClick={() => void refetch()}>Refresh</button>
      <ul>
        {data?.data.map((user) => (
          <li key={user.id}>{user.name}</li>
        ))}
      </ul>
    </>
  );
}
```

### 3. Write data with `useAxlyMutation`

```tsx
import { useAxlyMutation } from 'axly';
import { apiClient } from './apiClient';

interface NewUser {
  name: string;
  email: string;
}

export function CreateUser() {
  const { mutate, isPending, error } = useAxlyMutation<User, NewUser>({
    client: apiClient,
    onSuccess: () => apiClient.invalidate({ url: '/users' })
  });

  return (
    <button
      disabled={isPending}
      onClick={() =>
        mutate({
          method: 'POST',
          url: '/users',
          data: { name: 'Jane', email: 'jane@example.com' },
          successToast: true,
          errorToast: true
        })
      }>
      {isPending ? 'Saving…' : 'Create user'}
      {error && <span> — {error.message}</span>}
    </button>
  );
}
```

### 4. Or call the client directly

```typescript
import { apiClient } from './apiClient';

const response = await apiClient.request<User[]>({
  method: 'GET',
  url: '/users'
});
console.log(response.status, response.data);

// Only the body:
const users = await apiClient.requestData<User[]>({
  method: 'GET',
  url: '/users'
});
```

---

## 🎯 Core Concepts

### Single Configuration

Pass one config object. Its id is `'default'`, so requests never need a `configId`.

```typescript
const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  token: 'my-token'
});

await client.request({ method: 'GET', url: '/profile' });
```

### Multiple Configurations

Pass a map of named configs. The keys become a typed union, so a misspelled `configId` is a compile error.

```typescript
const client = createAxlyClient({
  default: {
    baseURL: 'https://api.example.com',
    token: 'main-token'
  },
  analytics: {
    baseURL: 'https://analytics.example.com',
    authScheme: 'Token',
    token: 'analytics-key'
  },
  publicApi: {
    baseURL: 'https://public.example.com'
  }
});

await client.request({ method: 'GET', url: '/me' }); // uses 'default'
await client.request({ configId: 'analytics', method: 'GET', url: '/stats' });
await client.request({ configId: 'publicApi', method: 'GET', url: '/status' });

// @ts-expect-error — 'payments' is not a configured id
await client.request({ configId: 'payments', method: 'GET', url: '/x' });
```

Each config gets its own Axios instance, token state, interceptors, idempotency store and server clock. Cache and dedupe keys include the config id, so configs never share cached responses.

### Client Options

The second argument tunes the client itself:

```typescript
const client = createAxlyClient(
  {
    main: { baseURL: 'https://api.example.com' },
    files: { baseURL: 'https://files.example.com' }
  },
  {
    defaultConfigId: 'main', // used when a request names no configId
    cacheMaxEntries: 1000 // LRU limit for cached responses (default 500)
  }
);

await client.request({ method: 'GET', url: '/me' }); // goes to 'main'
```

Without `defaultConfigId`, the default is `'default'` when such a key exists, otherwise the first key of the map.

### Request Lifecycle

For every call to `request` / `requestData` / `upload` / `download`:

1. **Resolve config** — `configId` or the default config.
2. **Cache** (GET + `cache`) — a fresh hit returns immediately; a stale hit returns immediately and refreshes in the background.
3. **Dedupe** (GET + `dedupe`/`dedupeRequests`) — joins an identical request already in flight.
4. **Build** — headers (dynamic headers → `customHeaders` → `Content-Type`), timeout, progress listeners, signals, `axlyMeta`.
5. **Auth** — `Authorization` from `getAccessToken` or the stored token (unless the caller set one).
6. **Idempotency** — attaches an `Idempotency-Key` to writes; coalesces identical in-flight writes.
7. **Send** with retries — on a `401` with refresh configured, refresh once and replay.
8. **Success** — state update, `response` event, success toast, cache write.
9. **Failure** — Blob error bodies parsed, `errorHandler`, `onUnauthorized`, `error` event, error toast, throws `RequestError`.

---

## 📚 API Reference

### createAxlyClient

```typescript
createAxlyClient(config: AxlyConfig, options?: AxlyClientOptions): AxlyClient<'default'>
createAxlyClient<CM extends Record<string, AxlyConfig>>(
  configs: CM,
  options?: AxlyClientOptions<keyof CM & string>
): AxlyClient<keyof CM & string>
```

| `AxlyClientOptions` | Type     | Default                        | Description                               |
| ------------------- | -------- | ------------------------------ | ----------------------------------------- |
| `defaultConfigId`   | `C`      | `'default'`, else first config | Config used when a request names none     |
| `cacheMaxEntries`   | `number` | `500`                          | Most cached responses kept (LRU eviction) |

### AxlyConfig

| Option                     | Type                                                          | Default                               | Description                                                                   |
| -------------------------- | ------------------------------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------- |
| `baseURL`                  | `string`                                                      | — (required)                          | Base URL for every request of this config                                     |
| `token`                    | `string \| null`                                              | —                                     | Token for single-token mode                                                   |
| `multiToken`               | `boolean`                                                     | `false`                               | Use `accessToken` + `refreshToken` instead of `token`                         |
| `accessToken`              | `string \| null`                                              | —                                     | Access token (multi-token mode)                                               |
| `refreshToken`             | `string \| null`                                              | —                                     | Refresh token (multi-token mode)                                              |
| `refreshEndpoint`          | `string`                                                      | —                                     | Endpoint called with `POST { refreshToken }` on a `401` (multi-token mode)    |
| `refreshTimeout`           | `number`                                                      | `10000`                               | Timeout of the refresh call in ms                                             |
| `onRefresh`                | `(tokens: RefreshTokens) => void`                             | —                                     | Called after a successful refresh                                             |
| `onRefreshFail`            | `(err: Error) => void`                                        | —                                     | Called when the refresh fails                                                 |
| `tokenCallbacks`           | `TokenCallbacks`                                              | —                                     | Read/write tokens from your own store                                         |
| `authScheme`               | `string \| null`                                              | `'Bearer'`                            | Prefix in `Authorization`; `null` or `''` sends the token raw                 |
| `headers`                  | `Record<string, string> \| () => Record<string, HeaderValue>` | —                                     | Headers on every request; a function is read per request                      |
| `withCredentials`          | `boolean`                                                     | —                                     | Send cookies cross-origin                                                     |
| `timeout`                  | `number \| (ctx: TimeoutContext) => number \| undefined`      | 100 s (upload 120 s, download 15 min) | Default timeout or per-request policy                                         |
| `axiosConfig`              | `Omit<CreateAxiosDefaults, 'baseURL'>`                        | —                                     | Extra Axios defaults (adapter, `paramsSerializer`, `xsrfCookieName`…)         |
| `requestInterceptors`      | `Array<(config) => MaybePromise<config>>`                     | —                                     | Axios request interceptors                                                    |
| `responseInterceptors`     | `Array<(response) => MaybePromise<response>>`                 | —                                     | Axios response interceptors                                                   |
| `errorHandler`             | `(err: AxiosError) => MaybePromise<AxiosResponse>`            | —                                     | Recover from errors; a returned response resolves the request                 |
| `onUnauthorized`           | `(err: AxiosError) => MaybePromise<void>`                     | —                                     | Called once for a final `401` on an authenticated request                     |
| `shouldHandleUnauthorized` | `(err: AxiosError) => boolean`                                | —                                     | Filter which `401`s reach `onUnauthorized`                                    |
| `ignoreStaleUnauthorized`  | `boolean`                                                     | `true`                                | Skip `onUnauthorized` for a `401` sent with a token that is no longer current |
| `toastHandler`             | `ToastHandler`                                                | —                                     | Function that shows toasts (browser only)                                     |
| `dedupeRequests`           | `boolean`                                                     | `false`                               | Dedupe identical in-flight GETs for this config                               |
| `shouldRetry`              | `(error: AxiosError, attempt: number) => boolean`             | network, 5xx, 408, 429                | Which errors are retried                                                      |
| `retryDelay`               | `number \| (attempt, error) => number`                        | exponential + jitter                  | Wait between retries                                                          |
| `idempotency`              | `boolean \| IdempotencyOptions`                               | `false`                               | Automatic `Idempotency-Key` for writes                                        |
| `parseErrorBlobs`          | `boolean`                                                     | `true`                                | Parse JSON/text error bodies of `responseType: 'blob'` requests               |
| `trackServerTime`          | `boolean`                                                     | `false`                               | Learn the server clock offset from `Date` headers                             |
| `unwrap`                   | `(body: unknown, response: AxiosResponse) => unknown`         | —                                     | What `requestData` resolves with                                              |

`TokenCallbacks`:

```typescript
interface TokenCallbacks {
  getAccessToken?: () =>
    string | null | undefined | Promise<string | null | undefined>;
  setAccessToken?: (token: string | null) => void;
  getRefreshToken?: () => string | null | undefined;
  setRefreshToken?: (token: string | null) => void;
}
```

`IdempotencyOptions`:

| Option            | Type                         | Default                              | Description                                               |
| ----------------- | ---------------------------- | ------------------------------------ | --------------------------------------------------------- |
| `header`          | `string`                     | `'Idempotency-Key'`                  | Header the key is sent in                                 |
| `methods`         | `string[]`                   | `['POST', 'PUT', 'PATCH', 'DELETE']` | Methods that get a key                                    |
| `coalesce`        | `boolean`                    | `true`                               | An identical write in flight is answered by the first one |
| `storage`         | `IdempotencyStorage \| null` | `localStorage` in browsers           | Where unsettled keys survive a reload; `null` = memory    |
| `storageKey`      | `string`                     | `'axly.idempotency.<configId>'`      | Storage entry name                                        |
| `maxAge`          | `number`                     | 24 h                                 | How long a stored key stays reusable                      |
| `maxStored`       | `number`                     | `50`                                 | Most keys kept in storage                                 |
| `inProgressCodes` | `string[]`                   | `['IDEMPOTENT_REQUEST_IN_PROGRESS']` | `409` body codes meaning "first attempt still running"    |
| `generateKey`     | `() => string`               | `crypto.randomUUID()` with fallback  | Key generator                                             |

### createAxlyNodeClient

Same signature as `createAxlyClient`, with `toastHandler` removed from every config. Use it on servers, in scripts and in workers. (Toasts never fire outside a browser anyway.)

```typescript
import { createAxlyNodeClient } from 'axly/client';

const client = createAxlyNodeClient({
  baseURL: 'https://api.example.com',
  token: process.env.API_TOKEN
});
```

### client.request

```typescript
client.request<T = unknown, D = unknown>(
  options: RequestOptions<D, C>,
  stateUpdater?: StateUpdater
): Promise<AxiosResponse<T>>
```

`T` is the response body type, `D` the request body type. Resolves with the full Axios response; rejects with `RequestError`, `CancelledError` or `AuthError`.

### RequestOptions

| Option                        | Type                                                    | Default                                       | Description                                                     |
| ----------------------------- | ------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------- |
| `method`                      | `'GET' \| 'POST' \| …`                                  | — (required)                                  | HTTP method                                                     |
| `url`                         | `string`                                                | — (required)                                  | Path (relative to `baseURL`) or absolute URL                    |
| `data`                        | `D`                                                     | —                                             | Request body                                                    |
| `params`                      | `Record<string, unknown>`                               | —                                             | Query parameters                                                |
| `configId`                    | `C`                                                     | default config                                | Which config to use                                             |
| `baseURL`                     | `string`                                                | config `baseURL`                              | Override the base URL for this request                          |
| `contentType`                 | `ContentType`                                           | `application/json` when there is a plain body | `Content-Type` header                                           |
| `customHeaders`               | `Record<string, string>`                                | —                                             | Extra headers (win over config headers)                         |
| `responseType`                | `'json' \| 'blob' \| 'text' \| …`                       | `'json'`                                      | Axios response type                                             |
| `timeout`                     | `number`                                                | config policy                                 | Timeout in ms; always wins                                      |
| `retry`                       | `number`                                                | `0`                                           | Number of retries                                               |
| `retryDelay`                  | `number \| (attempt, error) => number`                  | config                                        | Backoff override                                                |
| `shouldRetry`                 | `(error, attempt) => boolean`                           | config                                        | Retry predicate override                                        |
| `cancelable`                  | `boolean`                                               | `false`                                       | Create an `AbortController` (exposed through state / `useAxly`) |
| `onCancel`                    | `() => void`                                            | —                                             | Called when the request is cancelled                            |
| `signal`                      | `AbortSignal`                                           | —                                             | External abort signal                                           |
| `dedupe`                      | `boolean`                                               | `false`                                       | Dedupe this GET with identical in-flight GETs                   |
| `cache`                       | `boolean \| CacheOptions`                               | `false`                                       | Cache this GET (`true` = 5 min TTL)                             |
| `withCredentials`             | `boolean`                                               | config                                        | Send cookies for this request                                   |
| `onUploadProgress`            | `(percent: number) => void`                             | —                                             | Upload progress 0–100                                           |
| `onDownloadProgress`          | `(percent: number) => void`                             | —                                             | Download progress 0–100                                         |
| `toastHandler`                | `ToastHandler`                                          | config                                        | Toast function for this request                                 |
| `successToast`                | `boolean`                                               | `false`                                       | Toast on success                                                |
| `errorToast`                  | `boolean`                                               | `false`                                       | Toast on error                                                  |
| `customToastMessage`          | `string`                                                | body `message`                                | Success toast text                                              |
| `customToastMessageType`      | `string`                                                | `'success'`                                   | Success toast type                                              |
| `customErrorToastMessage`     | `string`                                                | server message                                | Error toast text                                                |
| `customErrorToastMessageType` | `string`                                                | `'error'`                                     | Error toast type                                                |
| `idempotencyKey`              | `string \| false`                                       | —                                             | Your own key, or `false` to skip automatic idempotency          |
| `context`                     | `Record<string, unknown>`                               | —                                             | App data for interceptors / `errorHandler`; never sent          |
| `axiosOptions`                | `Omit<AxiosRequestConfig, 'method' \| 'url' \| 'data'>` | —                                             | Raw Axios options (escape hatch)                                |

`CacheOptions`:

| Option                 | Type     | Default  | Description                                                      |
| ---------------------- | -------- | -------- | ---------------------------------------------------------------- |
| `ttl`                  | `number` | `300000` | Fresh period in ms                                               |
| `staleWhileRevalidate` | `number` | `0`      | Extra period in which the stale entry is served while refreshing |
| `key`                  | `string` | —        | Extra key segment (e.g. a version or `updatedAt`)                |

`StateData` (what a `stateUpdater` receives):

```typescript
type StateData = {
  isLoading: boolean;
  status: 'idle' | 'loading' | 'success' | 'error';
  uploadProgress: number; // 0–100
  downloadProgress: number; // 0–100
  abortController?: AbortController | null; // set when cancelable: true
};
```

A `stateUpdater` is called with partial objects or updater functions, like React's `setState`:

```typescript
let state: StateData = {
  isLoading: false,
  status: 'idle',
  uploadProgress: 0,
  downloadProgress: 0
};

const updater: StateUpdater = (update) => {
  state =
    typeof update === 'function' ? update(state) : { ...state, ...update };
  render(state);
};

await client.request(
  { method: 'GET', url: '/report', cancelable: true },
  updater
);
```

### client.requestData

```typescript
client.requestData<T = unknown, D = unknown>(
  options: DataRequestOptions<D, C>,
  stateUpdater?: StateUpdater
): Promise<T>
```

Like `request`, but resolves with the body — passed through the config's `unwrap` when there is one. `DataRequestOptions` adds `unwrap?: Unwrap | false` (`false` returns the raw body). See [requestData & Response Unwrapping](#requestdata--response-unwrapping).

### client.upload

```typescript
client.upload<T = unknown>(
  url: string,
  formData: FormData,
  opts?: UploadOptions<C>
): Promise<AxiosResponse<T>>
```

Sends `POST` with the `FormData` body (the runtime sets the multipart boundary). Default timeout is 120 s. Retries, toasts, idempotency and events work the same as `request`.

| `UploadOptions`                                                                                                                                        | Type                     | Description                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ | -------------------------- |
| `headers`                                                                                                                                              | `Record<string, string>` | Extra headers              |
| `timeout`                                                                                                                                              | `number`                 | Timeout in ms              |
| `onUploadProgress`                                                                                                                                     | `(percent) => void`      | Upload progress            |
| `onDownloadProgress`                                                                                                                                   | `(percent) => void`      | Response download progress |
| `baseURL`                                                                                                                                              | `string`                 | Override base URL          |
| `configId`                                                                                                                                             | `C`                      | Config to use              |
| `cancelable`, `onCancel`, `signal`                                                                                                                     |                          | Cancellation               |
| `retry`, `shouldRetry`                                                                                                                                 |                          | Retries                    |
| `idempotencyKey`, `context`                                                                                                                            |                          | Same as `RequestOptions`   |
| `toastHandler`, `successToast`, `errorToast`, `customToastMessage`, `customToastMessageType`, `customErrorToastMessage`, `customErrorToastMessageType` |                          | Toasts                     |

### client.download

```typescript
client.download<D = unknown>(
  options: DownloadOptions<D, C>,
  stateUpdater?: StateUpdater
): Promise<DownloadResult>
```

Fetches a file as a `Blob` (`responseType: 'blob'`, method defaults to `GET`, default timeout 15 min). It throws a `RequestError` for an empty file, and for a file whose type does not match `expectedType` (code `'ERR_UNEXPECTED_FILE_TYPE'`, message taken from the body when the server sent a JSON error with status 200).

`DownloadOptions` = `RequestOptions` without `responseType`, with an optional `method`, plus:

| Option             | Type                 | Default                                          | Description                          |
| ------------------ | -------------------- | ------------------------------------------------ | ------------------------------------ |
| `fileName`         | `string`             | `Content-Disposition` name                       | Saved file name                      |
| `save`             | `boolean`            | `true` when a file name is known                 | Save the file in the browser         |
| `expectedType`     | `string \| string[]` | —                                                | Allowed MIME types (substring match) |
| `wrongTypeMessage` | `string`             | `'The server returned an unexpected file type.'` | Error message when the type is wrong |

```typescript
interface DownloadResult {
  blob: Blob;
  fileName: string | null;
  response: AxiosResponse<Blob>;
}
```

### Token & Header Methods

| Method                                     | Description                                                                                                          |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `setAccessToken(token, configId?)`         | Store the token (`tokenCallbacks.setAccessToken`, `accessToken` or `token`) and update the header; `null` removes it |
| `setRefreshToken(token, configId?)`        | Store the refresh token                                                                                              |
| `setDefaultHeader(name, value, configId?)` | Add a header to every request of the config                                                                          |
| `clearDefaultHeader(name, configId?)`      | Remove a default header                                                                                              |

```typescript
// After login
client.setAccessToken(loginResponse.accessToken);
client.setRefreshToken(loginResponse.refreshToken);

// After logout
client.setAccessToken(null);
client.setRefreshToken(null);

// Default headers
client.setDefaultHeader('X-Tenant-Id', 'acme');
client.setDefaultHeader('X-Debug', true, 'analytics');
client.clearDefaultHeader('X-Tenant-Id');
```

### client.invalidate

```typescript
client.invalidate(options?: {
  configId?: C;
  url?: string | RegExp;
  predicate?: (key: string) => boolean;
}): void
```

Drops cached responses and forgets in-flight dedupe entries. With no options, everything is cleared. With several options, an entry must match all of them. Responses that were in flight across an `invalidate()` are returned to their callers but not cached.

```typescript
client.invalidate(); // everything
client.invalidate({ configId: 'analytics' }); // one config
client.invalidate({ url: '/users' }); // one URL
client.invalidate({ url: /^GET:default:\/users/ }); // regex over the cache key
client.invalidate({ predicate: (key) => key.includes('/reports') });
client.invalidate({ configId: 'default', url: '/users' }); // both must match
```

Cache keys look like `GET:<configId>:<url>:<sorted params JSON>:<sorted headers JSON>[:<extra>]`.

### client.on (Events)

```typescript
const off = client.on('error', (event) => {
  console.error(event.method, event.url, event.status);
});
off(); // unsubscribe
```

| Event          | Payload                                                                                         |
| -------------- | ----------------------------------------------------------------------------------------------- |
| `request`      | `{ configId, method, url, config }`                                                             |
| `response`     | `{ configId, method, url, config, status, durationMs, response }`                               |
| `error`        | `{ configId, method, url, config, status, durationMs, error, isNetworkError, pageTerminating }` |
| `retry`        | `{ configId, method, url, config, attempt, delayMs, error }`                                    |
| `refresh`      | `{ accessToken, refreshToken }`                                                                 |
| `refreshFail`  | `Error`                                                                                         |
| `unauthorized` | `AxiosError`                                                                                    |
| `invalidate`   | —                                                                                               |
| `destroy`      | —                                                                                               |

Event payloads are only built when someone listens.

### Other Client Methods

| Method                           | Description                                                                                    |
| -------------------------------- | ---------------------------------------------------------------------------------------------- |
| `cancelRequest(controller?)`     | Abort the given `AbortController`                                                              |
| `serverNow(configId?)`           | Server time in epoch ms (needs `trackServerTime`; device time otherwise)                       |
| `getServerTimeOffset(configId?)` | `server − device` clock offset in ms (`0` until a sample is taken)                             |
| `getInstance(configId?)`         | The underlying Axios instance                                                                  |
| `destroy()`                      | Clear cache, dedupe, refresh state and idempotency state; emit `destroy`; remove all listeners |

### useAxly

```typescript
useAxly<C extends string = 'default'>(client: AxlyClient<C>): UseAxlyResult<C>
```

Binds a client to a component and exposes request state:

| Field              | Type                                          | Description                              |
| ------------------ | --------------------------------------------- | ---------------------------------------- |
| `request`          | `(options) => Promise<AxiosResponse<T>>`      | `client.request` with state tracking     |
| `requestData`      | `(options) => Promise<T>`                     | `client.requestData` with state tracking |
| `download`         | `(options) => Promise<DownloadResult>`        | `client.download` with state tracking    |
| `cancelRequest`    | `() => void`                                  | Abort the current `cancelable` request   |
| `isLoading`        | `boolean`                                     | A request is running                     |
| `status`           | `'idle' \| 'loading' \| 'success' \| 'error'` | Status of the last request               |
| `uploadProgress`   | `number`                                      | 0–100                                    |
| `downloadProgress` | `number`                                      | 0–100                                    |
| `abortController`  | `AbortController \| null`                     | Controller of the current request        |

State is tracked by access: the component re-renders only for the fields it reads, and progress listeners are attached only when it reads `uploadProgress` / `downloadProgress`. `const { request } = useAxly(client)` never re-renders its host. State updates after unmount are ignored.

```tsx
import { useAxly } from 'axly';

function SaveButton({ payload }: { payload: Settings }) {
  const { request, isLoading } = useAxly(apiClient);

  return (
    <button
      disabled={isLoading}
      onClick={() =>
        request({
          method: 'PUT',
          url: '/settings',
          data: payload,
          successToast: true
        })
      }>
      {isLoading ? 'Saving…' : 'Save'}
    </button>
  );
}
```

### useAxlyQuery

```typescript
useAxlyQuery<T = unknown, D = unknown, C extends string = 'default'>(
  options: AxlyQueryOptions<T, D, C>
): AxlyQueryResult<T>
```

| Option            | Type                                   | Default      | Description                                                       |
| ----------------- | -------------------------------------- | ------------ | ----------------------------------------------------------------- |
| `client`          | `AxlyClient<C>`                        | — (required) | The client                                                        |
| `request`         | `RequestOptions<D, C>`                 | — (required) | The request to run                                                |
| `enabled`         | `boolean`                              | `true`       | Fetch only while `true`                                           |
| `refetchOnMount`  | `boolean`                              | `true`       | Fetch on mount; `false` waits for a request change or `refetch()` |
| `refetchInterval` | `number \| false`                      | `false`      | Poll every N ms                                                   |
| `onSuccess`       | `(response: AxiosResponse<T>) => void` | —            | Called after each successful fetch                                |
| `onError`         | `(error: Error) => void`               | —            | Called after each failed fetch                                    |

| Returns      | Type                       | Description                                    |
| ------------ | -------------------------- | ---------------------------------------------- |
| `data`       | `AxiosResponse<T> \| null` | Last successful response (body is `data.data`) |
| `error`      | `Error \| null`            | Last error                                     |
| `status`     | `RequestStatus`            | `idle`, `loading`, `success`, `error`          |
| `isLoading`  | `boolean`                  | `status === 'loading'`                         |
| `isFetching` | `boolean`                  | A fetch is running                             |
| `refetch`    | `() => Promise<void>`      | Fetch again                                    |

Behavior:

- A change of `configId`, `method`, `baseURL`, `url`, `params` or `data` refetches automatically (compared by value, so inline objects are fine).
- A newer fetch aborts the previous one; late responses from older fetches are dropped.
- Unmounting aborts the running fetch.
- A `signal` in `request` is honoured as well.

```tsx
function Orders({ status }: { status: string }) {
  const { data, isFetching } = useAxlyQuery<Order[]>({
    client: apiClient,
    request: {
      method: 'GET',
      url: '/orders',
      params: { status }, // changing `status` refetches
      cache: { ttl: 30_000 }
    },
    refetchInterval: 60_000
  });

  return <OrderTable rows={data?.data ?? []} loading={isFetching} />;
}
```

### useAxlyMutation

```typescript
useAxlyMutation<T = unknown, D = unknown, C extends string = 'default'>(
  options: AxlyMutationOptions<T, C>
): AxlyMutationResult<T, D, C>
```

| Option      | Type                                                                 | Description                 |
| ----------- | -------------------------------------------------------------------- | --------------------------- |
| `client`    | `AxlyClient<C>`                                                      | The client (required)       |
| `onSuccess` | `(response: AxiosResponse<T>) => void`                               | After a successful mutation |
| `onError`   | `(error: Error) => void`                                             | After a failed mutation     |
| `onSettled` | `(response: AxiosResponse<T> \| null, error: Error \| null) => void` | After either                |

| Returns       | Type                                                           | Description                                    |
| ------------- | -------------------------------------------------------------- | ---------------------------------------------- |
| `mutate`      | `(options: RequestOptions<D, C>) => void`                      | Fire and forget (errors go to state/callbacks) |
| `mutateAsync` | `(options: RequestOptions<D, C>) => Promise<AxiosResponse<T>>` | Await the result; rejects on error             |
| `isPending`   | `boolean`                                                      | A mutation is running                          |
| `data`        | `AxiosResponse<T> \| null`                                     | Last response                                  |
| `error`       | `Error \| null`                                                | Last error                                     |
| `status`      | `RequestStatus`                                                | Mutation status                                |
| `reset`       | `() => void`                                                   | Back to `idle`, clear data and error           |

```tsx
function DeleteUser({ id }: { id: number }) {
  const { mutateAsync, isPending, reset } = useAxlyMutation({
    client: apiClient,
    onSettled: () => apiClient.invalidate({ url: '/users' })
  });

  const onDelete = async () => {
    try {
      await mutateAsync({ method: 'DELETE', url: `/users/${id}` });
      reset();
    } catch (err) {
      alert(getErrorMessage(err));
    }
  };

  return (
    <button disabled={isPending} onClick={onDelete}>
      Delete
    </button>
  );
}
```

### useIdempotencyKey

```typescript
useIdempotencyKey(options?: UseIdempotencyKeyOptions): IdempotencyKeyHandle
```

Owns one form's idempotency key. See [Form-Owned Keys with useIdempotencyKey](#form-owned-keys-with-useidempotencykey).

| Option            | Type                         | Default        | Description                                       |
| ----------------- | ---------------------------- | -------------- | ------------------------------------------------- |
| `persistKey`      | `string \| null`             | `null`         | Identity under which the key survives a reload    |
| `storage`         | `IdempotencyStorage \| null` | `localStorage` | Where a persisted key is kept                     |
| `storagePrefix`   | `string`                     | `'axly.idem.'` | Prefix of the storage entry                       |
| `maxAge`          | `number`                     | 24 h           | How long a persisted key stays reusable           |
| `inProgressCodes` | `readonly string[]`          | default codes  | `409` codes meaning "first attempt still running" |

| Returns              | Description                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------- |
| `take(fingerprint?)` | The key for the next attempt; stable until settled (and, with a fingerprint, only for the same content) |
| `settle(error?)`     | Report the outcome: success or a definite refusal mints a new key next time; no answer keeps it         |
| `reset()`            | Drop the key (form reset or abandoned)                                                                  |

### Error Classes

| Class            | When                                                         | Fields                                                                        |
| ---------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `RequestError`   | Any failed request (HTTP error, network, timeout, bad file)  | `message`, `status`, `data`, `response`, `code`, `original`, `isNetworkError` |
| `CancelledError` | The request was aborted (`cancelable`, `signal`, retry wait) | `message: 'Request cancelled'`                                                |
| `AuthError`      | Token refresh failed or was impossible                       | `message`                                                                     |

```typescript
import { AuthError, CancelledError, RequestError } from 'axly';

try {
  await client.request({ method: 'GET', url: '/secure' });
} catch (err) {
  if (err instanceof CancelledError) return;
  if (err instanceof AuthError) return redirectToLogin();
  if (err instanceof RequestError) {
    console.log(err.status); // 404, 500… or null
    console.log(err.data); // response body
    console.log(err.code); // 'ERR_NETWORK', 'ECONNABORTED', …
    console.log(err.isNetworkError); // true when no response arrived
    console.log(err.original); // the original AxiosError
  }
}
```

### Utilities

All exported from `axly` and `axly/client`.

#### Errors & messages

| Export                                             | Description                                              |
| -------------------------------------------------- | -------------------------------------------------------- |
| `getErrorMessage(error, fallback?, options?)`      | The best human-readable line for a toast                 |
| `getErrorMessageAsync(error, fallback?, options?)` | Same, reading Blob error bodies first                    |
| `getFieldErrors(error, options?)`                  | Per-field validation messages keyed by form field name   |
| `extractServerMessage(data)`                       | Message from common error envelopes                      |
| `getErrorStatus(error)`                            | HTTP status or `undefined`                               |
| `getErrorData(error)`                              | Error response body                                      |
| `getServerErrorCode(error)`                        | `code` or `error.code` from the body                     |
| `isNetworkError(error)`                            | No response arrived (and not cancelled)                  |
| `isTimeoutError(error)`                            | Code `ECONNABORTED` / `ETIMEDOUT`                        |
| `isCancelledError(error)`                          | The request was cancelled                                |
| `readBlobData(data)`                               | Blob → JSON / text                                       |
| `DEFAULT_STATUS_MESSAGES`                          | Messages for 400, 401, 403, 404, 408, 409, 413, 422, 429 |
| `SERVER_ERROR_MESSAGE`, `NETWORK_ERROR_MESSAGE`    | Default 5xx / network messages                           |

#### Idempotency

| Export                                                                                                         | Description                                                                         |
| -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `idempotentRequest(key, retry = 5)`                                                                            | Options to spread into one retry-safe write                                         |
| `createIdempotencyKey()`                                                                                       | A new UUID key                                                                      |
| `fingerprintBody(data)`                                                                                        | Stable hash of a body, files included                                               |
| `serializeBody(data)`, `hashString(input)`                                                                     | Building blocks of `fingerprintBody`                                                |
| `isIndeterminateError(error, codes?)`                                                                          | Nobody knows whether the write landed (no response, 408, 429, 5xx, in-progress 409) |
| `isDefiniteRefusal(error, codes?)`                                                                             | The server refused (4xx); a new key is needed                                       |
| `isRequestInProgress(error, codes?)`                                                                           | `409` "first attempt still running"                                                 |
| `isIdempotencyKeyReused(error, codes?)`                                                                        | `409` "key reused with different content"                                           |
| `isReplayedResponse(response, header?)`                                                                        | The response is a stored replay (`Idempotent-Replay: true`)                         |
| `DEFAULT_IDEMPOTENCY_HEADER`, `DEFAULT_REPLAY_HEADER`, `DEFAULT_IN_PROGRESS_CODES`, `DEFAULT_KEY_REUSED_CODES` | Defaults                                                                            |

#### Files

| Export                                           | Description                                              |
| ------------------------------------------------ | -------------------------------------------------------- |
| `saveBlobAsFile(blob, fileName)`                 | Save a Blob as a file in the browser                     |
| `showBlobInWindow(window, blob, revokeAfterMs?)` | Show a Blob in a window you opened before the fetch      |
| `parseContentDispositionFileName(header)`        | File name from `Content-Disposition` (incl. `filename*`) |

#### Timing, retries & batches

| Export                                               | Description                              |
| ---------------------------------------------------- | ---------------------------------------- |
| `createTimeoutPolicy({ read, write, transfer })`     | Timeout policy by request kind           |
| `runInChunks(options)`                               | Send a large list in sequential chunks   |
| `isTransientError(error)`                            | Default retry predicate of `runInChunks` |
| `delay(ms, signal?)`                                 | Abortable sleep                          |
| `exponentialBackoffWithJitter(attempt, base?, cap?)` | The default retry delay                  |
| `parseRetryAfter(value, now?)`                       | `Retry-After` header → ms                |

#### Environment & misc

| Export                                      | Description                                            |
| ------------------------------------------- | ------------------------------------------------------ |
| `isBrowser`                                 | `true` in a browser                                    |
| `markPageTerminating()`                     | Declare a scripted navigation is about to happen       |
| `isPageTerminating()`                       | The page is being unloaded                             |
| `installPageLifecycle()`                    | Arm teardown detection (clients do this automatically) |
| `isObject(v)`, `hasMessageInResponse(data)` | Type guards                                            |
| `sanitizeToastMessage(message)`             | Strip HTML tags and trim                               |

---

## 💡 Usage Guides

### Basic Requests

```typescript
interface Post {
  id: number;
  title: string;
  body: string;
}

// GET
const { data: posts } = await client.request<Post[]>({
  method: 'GET',
  url: '/posts'
});

// POST — `D` types the body
const created = await client.request<Post, Omit<Post, 'id'>>({
  method: 'POST',
  url: '/posts',
  data: { title: 'Hello', body: 'World' }
});

// PUT
await client.request<Post>({
  method: 'PUT',
  url: `/posts/${created.data.id}`,
  data: { ...created.data, title: 'Hello again' }
});

// PATCH
await client.request({
  method: 'PATCH',
  url: '/posts/1',
  data: { title: 'Patched' }
});

// DELETE
await client.request({ method: 'DELETE', url: '/posts/1' });

// Absolute URL / other base URL for one call
await client.request({ method: 'GET', url: 'https://status.example.com/ping' });
await client.request({
  method: 'GET',
  url: '/health',
  baseURL: 'https://internal.example.com'
});
```

### Query Params, Headers & Content Types

```typescript
// Query params
await client.request({
  method: 'GET',
  url: '/search',
  params: { q: 'axly', page: 2, tags: ['http', 'react'] }
});

// Extra headers for one request
await client.request({
  method: 'GET',
  url: '/reports',
  customHeaders: { 'Accept-Language': 'gu-IN', 'X-Request-Source': 'dashboard' }
});

// Form-urlencoded body
await client.request({
  method: 'POST',
  url: '/oauth/token',
  data: new URLSearchParams({ grant_type: 'client_credentials' })
  // Content-Type is set by the runtime for URLSearchParams
});

// Explicit content type
await client.request({
  method: 'POST',
  url: '/notes',
  data: 'Plain text note',
  contentType: 'text/plain'
});

// Text / binary responses
const { data: html } = await client.request<string>({
  method: 'GET',
  url: '/page',
  responseType: 'text'
});
const { data: bytes } = await client.request<ArrayBuffer>({
  method: 'GET',
  url: '/image.png',
  responseType: 'arraybuffer'
});
```

A plain body gets `Content-Type: application/json` by default. `FormData`, `URLSearchParams`, `Blob` and `ArrayBuffer` bodies keep the type their runtime sets, and a bare `multipart/form-data` (without boundary) on a `FormData` body is removed so the boundary is never lost.

### requestData & Response Unwrapping

Most APIs wrap the payload: `{ success, message, data }`. Set `unwrap` once on the config and `requestData` resolves straight to the payload:

```typescript
interface Envelope<T> {
  success: boolean;
  message: string;
  data: T;
}

const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  unwrap: (body) => (body as Envelope<unknown>).data
});

const user = await client.requestData<User>({ method: 'GET', url: '/me' });
//    ^? User

// Per-request override
const raw = await client.requestData<Envelope<User>>({
  method: 'GET',
  url: '/me',
  unwrap: false
});
const count = await client.requestData<number>({
  method: 'GET',
  url: '/users/count',
  unwrap: (body) => (body as { total: number }).total
});

// The response is still available to unwrap
const withHeader = await client.requestData<{ items: Item[]; total: number }>({
  method: 'GET',
  url: '/items',
  unwrap: (body, response) => ({
    items: body as Item[],
    total: Number(response.headers['x-total-count'])
  })
});
```

`request` is never affected by `unwrap`.

### Authentication (Single Token)

```typescript
const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  token: localStorage.getItem('token') // sent as `Authorization: Bearer <token>`
});

// Login
const { data } = await client.request<{ token: string }>({
  method: 'POST',
  url: '/auth/login',
  data: { email, password }
});
localStorage.setItem('token', data.token);
client.setAccessToken(data.token);

// Logout
localStorage.removeItem('token');
client.setAccessToken(null);

// A request with its own Authorization header is left alone
await client.request({
  method: 'GET',
  url: '/impersonate',
  customHeaders: { Authorization: `Bearer ${otherToken}` }
});
```

### Access + Refresh Tokens

With `multiToken: true` and a `refreshEndpoint`, a `401` triggers a refresh and the request is replayed once with the new token. Concurrent `401`s share a single refresh call.

```typescript
const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  multiToken: true,
  accessToken: localStorage.getItem('accessToken'),
  refreshToken: localStorage.getItem('refreshToken'),
  refreshEndpoint: '/auth/refresh',
  refreshTimeout: 10_000,
  onRefresh: ({ accessToken, refreshToken }) => {
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
  },
  onRefreshFail: () => {
    localStorage.clear();
    window.location.href = '/login';
  }
});
```

The refresh call is:

```http
POST /auth/refresh
Content-Type: application/json

{ "refreshToken": "<current refresh token>" }
```

and must answer `{ "accessToken": "...", "refreshToken": "..." }` (`refreshToken` is optional — the old one is kept when missing). When the refresh fails, `onRefreshFail` runs, the `refreshFail` event fires and the request rejects with `AuthError`.

### Token Callbacks

Keep tokens in one place (a store, cookies, secure storage) and let Axly read/write them:

```typescript
import { useAuthStore } from './authStore';

const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  multiToken: true,
  refreshEndpoint: '/auth/refresh',
  tokenCallbacks: {
    getAccessToken: () => useAuthStore.getState().accessToken,
    setAccessToken: (t) => useAuthStore.setState({ accessToken: t }),
    getRefreshToken: () => useAuthStore.getState().refreshToken,
    setRefreshToken: (t) => useAuthStore.setState({ refreshToken: t })
  }
});
```

`getAccessToken` is read on **every** request (in both modes), so the header always carries the current token. It may be async:

```typescript
const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  tokenCallbacks: {
    getAccessToken: async () => {
      const session = await getSession(); // e.g. Firebase / Auth.js / Supabase
      return session?.accessToken ?? null;
    }
  }
});
```

When the getter returns `null`/`undefined`, the stored `token` / `accessToken` is used.

### Custom Auth Scheme

```typescript
// Authorization: Token abc123
createAxlyClient({ baseURL, token: 'abc123', authScheme: 'Token' });

// Authorization: abc123   (raw)
createAxlyClient({ baseURL, token: 'abc123', authScheme: null });

// API key in another header — no Authorization at all
createAxlyClient({ baseURL, headers: { 'X-API-Key': process.env.API_KEY! } });
```

### Handling 401s (onUnauthorized)

`onUnauthorized` runs once for a final `401` on a request that **carried an `Authorization` header** — a login form's wrong password does not trigger it. It is awaited before the request rejects, and concurrent `401`s share one call.

```typescript
const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  tokenCallbacks: { getAccessToken: () => auth.token },
  onUnauthorized: async () => {
    await auth.signOut();
    router.navigate('/login?expired=1');
  },
  // Some endpoints return 401 without meaning "session expired"
  shouldHandleUnauthorized: (err) =>
    !err.config?.url?.startsWith('/integrations/')
});
```

- With `ignoreStaleUnauthorized` (default `true`), a `401` for a token that is **no longer current** (the user signed out, or signed in again while the request was in flight) is ignored.
- With refresh configured, `onUnauthorized` fires only when the request still gets `401` after a successful refresh; a failed refresh goes to `onRefreshFail` instead.
- The `unauthorized` event fires right before `onUnauthorized`.

### Dynamic Headers

Static headers are set once; a function is read on every request (`null`/`undefined` values are skipped):

```typescript
const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  headers: () => ({
    'X-Tenant-Id': tenantStore.currentTenantId,
    'X-Timezone': Intl.DateTimeFormat().resolvedOptions().timeZone,
    'X-App-Version': import.meta.env.VITE_APP_VERSION,
    'X-Impersonate': adminStore.impersonatedUserId // skipped when null
  })
});
```

Precedence: dynamic `headers` → `setDefaultHeader` defaults → per-request `customHeaders` (wins).

### Cookies & withCredentials

```typescript
// Cookie-based session for the whole config
const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  withCredentials: true,
  axiosConfig: {
    xsrfCookieName: 'csrftoken',
    xsrfHeaderName: 'X-CSRFToken'
  }
});

// Only for one request
await client.request({
  method: 'GET',
  url: '/session',
  withCredentials: true
});
```

### Timeouts & Timeout Policies

Defaults: **100 s** for requests, **120 s** for `upload`, **15 min** for `download`. A numeric config `timeout` applies to regular requests only, so it never cuts off a large transfer. A per-request `timeout` always wins.

```typescript
// One number for regular requests
createAxlyClient({ baseURL, timeout: 30_000 });

// By request kind
import { createTimeoutPolicy } from 'axly';

createAxlyClient({
  baseURL,
  timeout: createTimeoutPolicy({
    read: 20_000, // GET / HEAD / OPTIONS
    write: 60_000, // POST / PUT / PATCH / DELETE
    transfer: 10 * 60_000 // blob/arraybuffer/stream responses, FormData/Blob uploads
  })
});

// Fully custom — return undefined to fall back to the default
createAxlyClient({
  baseURL,
  timeout: ({ url, method }) =>
    url.startsWith('/reports') ? 5 * 60_000
    : method === 'GET' ? 15_000
    : undefined
});

// Per request
await client.request({ method: 'GET', url: '/slow', timeout: 120_000 });
```

`TimeoutContext` = `{ configId, method, url, responseType, data }`.

### Retry Logic

Retries are off by default (`retry: 0`). By default, only network errors, timeouts, `5xx`, `408` and `429` are retried, with exponential backoff and jitter (`500ms · 2^attempt` + up to 500 ms, capped at 30 s). A `Retry-After` header on `429`/`503` is honoured (up to 60 s).

```typescript
// Retry up to 3 times
await client.request({ method: 'GET', url: '/flaky', retry: 3 });

// Fixed delay
await client.request({
  method: 'GET',
  url: '/flaky',
  retry: 3,
  retryDelay: 1000
});

// Custom delay
await client.request({
  method: 'GET',
  url: '/flaky',
  retry: 5,
  retryDelay: (attempt) => 250 * (attempt + 1)
});

// Custom predicate
await client.request({
  method: 'GET',
  url: '/flaky',
  retry: 3,
  shouldRetry: (error, attempt) => error.response?.status === 503 && attempt < 2
});

// Config-wide defaults
createAxlyClient({
  baseURL,
  shouldRetry: (error) => !error.response || error.response.status >= 500,
  retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10_000)
});
```

A pending retry wait is cancelled by `signal` / `cancelRequest`, and each retry fires the `retry` event. Only retry writes that are idempotent — see [Automatic Idempotency](#automatic-idempotency); keyed writes get a safe retry predicate automatically.

### Request Deduplication

Identical concurrent `GET`s (same config, URL, params and headers) share one network call:

```typescript
// Per request
const [a, b] = await Promise.all([
  client.request({ method: 'GET', url: '/me', dedupe: true }),
  client.request({ method: 'GET', url: '/me', dedupe: true })
]); // one HTTP call

// For a whole config
createAxlyClient({ baseURL, dedupeRequests: true });
```

### Response Caching

Only `GET` responses are cached, in memory, per client.

```typescript
// 5 minutes (default TTL)
await client.request({ method: 'GET', url: '/countries', cache: true });

// Custom TTL
await client.request({
  method: 'GET',
  url: '/config',
  cache: { ttl: 60_000 }
});
```

#### Stale-While-Revalidate

For `ttl` the cached response is fresh. For the next `staleWhileRevalidate` ms it is still returned immediately, while one background request refreshes it (background errors are ignored).

```typescript
await client.request({
  method: 'GET',
  url: '/dashboard/stats',
  cache: { ttl: 30_000, staleWhileRevalidate: 5 * 60_000 }
});
```

#### Custom cache key

Add a segment so a new version misses the old entry:

```typescript
await client.request({
  method: 'GET',
  url: `/orders/${order.id}`,
  cache: { ttl: 10 * 60_000, key: order.updatedAt }
});
```

#### Invalidate after writes

```typescript
await client.request({ method: 'POST', url: '/users', data: newUser });
client.invalidate({ url: '/users' });
```

The cache keeps at most `cacheMaxEntries` responses (least recently used are dropped), and its sweep timer never keeps a Node process alive.

### Progress Tracking

```typescript
// Callbacks
await client.request({
  method: 'POST',
  url: '/import',
  data: bigPayload,
  onUploadProgress: (p) => console.log(`Upload ${p}%`),
  onDownloadProgress: (p) => console.log(`Download ${p}%`)
});
```

```tsx
// React state
function Uploader() {
  const { request, uploadProgress, isLoading } = useAxly(apiClient);

  const onFile = (file: File) => {
    const form = new FormData();
    form.append('file', file);
    void request({ method: 'POST', url: '/files', data: form });
  };

  return (
    <>
      <input
        type='file'
        onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
      />
      {isLoading && <progress value={uploadProgress} max={100} />}
    </>
  );
}
```

Progress is reported in whole percents and only when it changes. It needs the server to send a size (`Content-Length`) for downloads.

### File Upload

```typescript
const form = new FormData();
form.append('avatar', file);
form.append('userId', '42');

const { data } = await client.upload<{ url: string }>('/upload/avatar', form, {
  onUploadProgress: (p) => setProgress(p),
  headers: { 'X-Folder': 'avatars' },
  timeout: 5 * 60_000,
  successToast: true,
  customToastMessage: 'Avatar updated',
  errorToast: true
});

// Multiple files
const files = new FormData();
for (const f of fileList) files.append('files', f);
await client.upload('/upload/batch', files);
```

`client.upload` does not report to a `useAxly` state. For progress state in React, call `request` from `useAxly` with a `FormData` body (see [Progress Tracking](#progress-tracking)).

### File Download

```typescript
// Browser: fetch and save (name from Content-Disposition)
await client.download({
  url: '/reports/monthly',
  params: { month: '2026-11' }
});

// Explicit name, type check, progress
const { blob, fileName } = await client.download({
  url: `/invoices/${id}/pdf`,
  fileName: `invoice-${id}.pdf`,
  expectedType: 'application/pdf',
  wrongTypeMessage: 'The invoice could not be generated.',
  onDownloadProgress: (p) => setProgress(p)
});

// POST that returns a file
await client.download({
  method: 'POST',
  url: '/exports',
  data: { format: 'xlsx', filters },
  expectedType: [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/octet-stream'
  ]
});

// Just get the Blob, don't save
const { blob: image } = await client.download({
  url: '/avatar.png',
  save: false
});
const objectUrl = URL.createObjectURL(image);
```

```tsx
// With React state
function ExportButton() {
  const { download, isLoading, downloadProgress } = useAxly(apiClient);

  return (
    <button
      disabled={isLoading}
      onClick={() =>
        download({
          url: '/export.csv',
          fileName: 'export.csv',
          errorToast: true
        })
      }>
      {isLoading ? `Downloading ${downloadProgress}%` : 'Export CSV'}
    </button>
  );
}
```

Error bodies of blob requests are parsed back to JSON/text (`parseErrorBlobs`, default `true`), so `getErrorMessage(err)` and error toasts show the server's message.

### Opening a File in a New Tab

A window opened after an `await` is blocked as a pop-up — open it first, then fill it:

```typescript
import { showBlobInWindow } from 'axly';

async function openInvoice(id: string) {
  const win = window.open('', '_blank');
  if (!win) return;
  try {
    const { blob } = await client.download({
      url: `/invoices/${id}/pdf`,
      save: false,
      expectedType: 'application/pdf'
    });
    showBlobInWindow(win, blob); // URL revoked after 60 s
  } catch (err) {
    win.close();
    toast.error(getErrorMessage(err));
  }
}
```

### Request Cancellation

```tsx
// useAxly
function Search() {
  const { request, cancelRequest, isLoading } = useAxly(apiClient);

  const run = () =>
    request({
      method: 'GET',
      url: '/search/heavy',
      cancelable: true,
      onCancel: () => console.log('cancelled')
    }).catch((err) => {
      if (!isCancelledError(err)) throw err;
    });

  return (
    <>
      <button onClick={run}>Search</button>
      {isLoading && <button onClick={cancelRequest}>Cancel</button>}
    </>
  );
}
```

```typescript
// Without React: keep the controller from the state updater
let controller: AbortController | null = null;

const promise = client.request(
  { method: 'GET', url: '/long-task', cancelable: true },
  (update) => {
    if (typeof update !== 'function' && 'abortController' in update) {
      controller = update.abortController ?? null;
    }
  }
);

client.cancelRequest(controller); // rejects `promise` with CancelledError
```

A cancelled request rejects with `CancelledError`, calls `onCancel`, and does not fire toasts.

### External Abort Signals (TanStack Query)

Pass any `AbortSignal` — it also works together with `cancelable`:

```typescript
const controller = new AbortController();
setTimeout(() => controller.abort(), 5000);
await client.request({
  method: 'GET',
  url: '/slow',
  signal: controller.signal
});

// TanStack Query
import { useQuery } from '@tanstack/react-query';

const { data } = useQuery({
  queryKey: ['users', page],
  queryFn: ({ signal }) =>
    apiClient.requestData<User[]>({
      method: 'GET',
      url: '/users',
      params: { page },
      signal
    })
});
```

### Toast Notifications

Plug in any toast library. Toasts are off by default and only fire in a browser.

```typescript
import { toast } from 'react-hot-toast';
import type { ToastHandler } from 'axly';

const toastHandler: ToastHandler = (message, type) => {
  if (type === 'success') toast.success(message);
  else if (type === 'error') toast.error(message);
  else toast(message);
};

const client = createAxlyClient({ baseURL, toastHandler });
```

```typescript
// Success toast — uses `message` from the response body
await client.request({
  method: 'POST',
  url: '/items',
  data,
  successToast: true
});

// Custom texts and types
await client.request({
  method: 'DELETE',
  url: '/items/1',
  successToast: true,
  customToastMessage: 'Item deleted',
  customToastMessageType: 'info',
  errorToast: true,
  customErrorToastMessage: 'Could not delete the item',
  customErrorToastMessageType: 'warning'
});

// Different handler for one request
await client.request({
  method: 'POST',
  url: '/publish',
  successToast: true,
  toastHandler: (msg) => showBanner(msg)
});
```

- The success message is `customToastMessage`, else `response.data.message`; without either, no toast.
- The error message is `customErrorToastMessage`, else the server message (`extractServerMessage`), else `'An error occurred'`.
- HTML tags are stripped from messages.

### Error Handling

Every failure rejects with an Axly error class:

```typescript
import { RequestError, CancelledError, AuthError, getErrorMessage } from 'axly';

try {
  const { data } = await client.request<Order>({
    method: 'GET',
    url: '/orders/1'
  });
} catch (err) {
  if (err instanceof CancelledError) return;
  if (err instanceof AuthError) {
    redirectToLogin();
    return;
  }
  if (err instanceof RequestError) {
    if (err.status === 404) return showNotFound();
    if (err.isNetworkError) return showOffline();
  }
  toast.error(getErrorMessage(err));
}
```

Status-based helpers work on both `RequestError` and raw `AxiosError`:

```typescript
import {
  getErrorStatus,
  getErrorData,
  getServerErrorCode,
  isNetworkError,
  isTimeoutError,
  isCancelledError
} from 'axly';

try {
  await client.request({ method: 'POST', url: '/subscriptions/renew' });
} catch (err) {
  getErrorStatus(err); // 422 | undefined
  getErrorData(err); // response body
  getServerErrorCode(err); // 'SUBSCRIPTION_EXPIRED' from { code } or { error: { code } }
  isNetworkError(err); // offline / DNS / CORS / timeout
  isTimeoutError(err); // ECONNABORTED / ETIMEDOUT
  isCancelledError(err);
}
```

### Readable Error Messages

`getErrorMessage` picks the best line for a toast: the server's message, else what the status means, else (for errors that never reached a server) the error's own message, else your fallback. It never returns Axios's "Request failed with status code 403".

```typescript
import {
  getErrorMessage,
  getErrorMessageAsync,
  extractServerMessage
} from 'axly';

toast.error(getErrorMessage(err));
toast.error(getErrorMessage(err, 'Could not save the order.'));

// Your own status messages / network text
getErrorMessage(err, 'Failed', {
  statusMessages: {
    403: 'Ask your admin for access.',
    409: 'Someone else edited this.'
  },
  networkMessage: 'You are offline.',
  serverMessage: 'Our server had a problem.'
});

// Disable the built-in status messages
getErrorMessage(err, 'Failed', { statusMessages: false });

// Custom envelope
getErrorMessage(err, 'Failed', {
  extract: (data) => (data as { error_description?: string }).error_description
});

// Error body still a Blob (raw axios blob request)
const message = await getErrorMessageAsync(err);

// Directly from a body
extractServerMessage({ error: { message: 'Email taken' } }); // 'Email taken'
extractServerMessage({ errors: [{ message: 'Name required' }] }); // 'Name required'
extractServerMessage({ detail: 'Not found' }); // 'Not found'
extractServerMessage('<html>…</html>'); // undefined
```

Understood envelopes: `{ message }`, `{ error: string }`, `{ error: { message | issues | fieldErrors } }`, `{ errors: [...] }`, `{ detail }`, and plain text (HTML pages are ignored).

### Form Field Errors

`getFieldErrors` turns a validation error into `{ fieldName: message }`, ready for a form library. It understands Zod issues, `flatten().fieldErrors`, express-validator, FastAPI, Laravel and Rails style bodies — at the top level or under `error`.

```typescript
import { getFieldErrors } from 'axly';
import { useForm } from 'react-hook-form';

type OrderForm = { customer: string; 'items[0].quantity': number };

const { setError, handleSubmit } = useForm<OrderForm>();

const onSubmit = handleSubmit(async (values) => {
  try {
    await apiClient.request({ method: 'POST', url: '/orders', data: values });
  } catch (err) {
    const fields = getFieldErrors<keyof OrderForm & string>(err);
    for (const [name, message] of Object.entries(fields)) {
      setError(name as keyof OrderForm, { message });
    }
    if (Object.keys(fields).length === 0) toast.error(getErrorMessage(err));
  }
});
```

```typescript
// { error: { issues: [{ path: ['items', 0, 'quantity'], message: 'Too small' }] } }
getFieldErrors(err); // { 'items[0].quantity': 'Too small' }

// { errors: { email: ['The email has already been taken.'] } }   (Laravel)
getFieldErrors(err); // { email: 'The email has already been taken.' }

// Custom path format
getFieldErrors(err, { formatPath: (path) => path.join('.') }); // 'items.0.quantity'

// Custom extractor (tried first)
getFieldErrors(err, {
  extract: (data) => (data as { invalid?: Record<string, string> }).invalid
});
```

### Global errorHandler

`errorHandler` sees every Axios error after retries. Return a response to resolve the request with it; throw to let it fail normally.

```typescript
const client = createAxlyClient({
  baseURL,
  errorHandler: async (err) => {
    // Serve an offline fallback for one endpoint
    if (!err.response && err.config?.url === '/feature-flags') {
      return {
        data: { flags: {} },
        status: 200,
        statusText: 'OK (offline fallback)',
        headers: {},
        config: err.config
      } as AxiosResponse;
    }
    throw err; // everything else fails as usual
  }
});
```

### Interceptors

```typescript
import type { InternalAxiosRequestConfig, AxiosResponse } from 'axios';

const client = createAxlyClient({
  baseURL,
  requestInterceptors: [
    (config: InternalAxiosRequestConfig) => {
      config.headers.set('X-Request-Id', crypto.randomUUID());
      return config;
    },
    async (config) => {
      config.headers.set('X-Device', await getDeviceId());
      return config;
    }
  ],
  responseInterceptors: [
    (response: AxiosResponse) => {
      const ms =
        Date.now() - (response.config.axlyMeta?.startedAt ?? Date.now());
      console.debug(`${response.config.url} ${response.status} in ${ms}ms`);
      return response;
    }
  ]
});

// Or use the Axios instance directly
client.getInstance().interceptors.response.use(undefined, (error) => {
  reportToSentry(error);
  return Promise.reject(error);
});
```

### Per-Request Context

Pass app-level flags to interceptors, adapters and `errorHandler` without marker headers. `context` is never sent to the server.

```typescript
const client = createAxlyClient({
  baseURL,
  requestInterceptors: [
    (config) => {
      if (config.axlyMeta?.context?.['skipTenant'] !== true) {
        config.headers.set('X-Tenant-Id', tenant.id);
      }
      return config;
    }
  ],
  errorHandler: (err) => {
    if (err.config?.axlyMeta?.context?.['silent']) {
      // e.g. don't report background polling errors
    }
    throw err;
  }
});

await client.request({
  method: 'GET',
  url: '/public/plans',
  context: { skipTenant: true, silent: true }
});
```

### Request Metadata (axlyMeta)

Every request Axly sends carries `config.axlyMeta` — readable in interceptors, `errorHandler`, `err.config` and `response.config`:

```typescript
interface AxlyRequestMeta {
  configId: string;
  startedAt: number; // Date.now() before the first attempt
  attempt: number; // zero-based attempt on the wire
  idempotencyKey?: string;
  context?: Record<string, unknown>;
}
```

```typescript
client.on('response', ({ response }) => {
  const meta = response.config.axlyMeta;
  console.log(
    meta?.configId,
    'attempt',
    meta?.attempt,
    'key',
    meta?.idempotencyKey
  );
});
```

### Automatic Idempotency

For APIs that support the `Idempotency-Key` header, Axly can make every write safe to retry:

```typescript
const client = createAxlyClient({
  baseURL,
  idempotency: true // or IdempotencyOptions
});

await client.request({
  method: 'POST',
  url: '/orders',
  data: order,
  retry: 3 // safe: every attempt carries the same key
});
```

How it works:

- Each `POST`/`PUT`/`PATCH`/`DELETE` gets an `Idempotency-Key`. An **identical** write (method + URL + params + body, files included) keeps the **same key** until its outcome is known.
- **Success** or a **definite refusal** (4xx) → the next identical write gets a new key.
- **No answer** (network, timeout, 408, 429, 5xx) → the key is kept, and stored (default `localStorage`) so a manual retry — even after a reload — is replayed by the server instead of writing twice.
- An identical write **still in flight** is answered by the first one (`coalesce`), e.g. a double-clicked submit.
- Keyed writes retry on indeterminate errors, including the server's `409 IDEMPOTENT_REQUEST_IN_PROGRESS`.

```typescript
// Options
createAxlyClient({
  baseURL,
  idempotency: {
    header: 'X-Idempotency-Key',
    methods: ['POST', 'PATCH'],
    coalesce: true,
    storage: sessionStorage, // or null for memory only
    maxAge: 12 * 60 * 60_000,
    maxStored: 100,
    inProgressCodes: ['REQUEST_IN_PROGRESS'],
    generateKey: () => `web-${crypto.randomUUID()}`
  }
});

// Skip for one request
await client.request({
  method: 'POST',
  url: '/analytics',
  data,
  idempotencyKey: false
});

// Was this a replay of an earlier attempt?
import { isReplayedResponse } from 'axly';
const res = await client.request({ method: 'POST', url: '/payments', data });
if (isReplayedResponse(res)) console.log('Already processed earlier');
```

### Caller-Owned Idempotency Keys

An explicit key is always sent (even without `idempotency` on the config) and is never replaced:

```typescript
import { createIdempotencyKey, idempotentRequest } from 'axly';

const key = createIdempotencyKey();

// Spread in a retry-safe preset: key + 5 retries on indeterminate errors + no error toast
await client.request({
  method: 'POST',
  url: '/payments',
  data: payment,
  ...idempotentRequest(key)
});

// Or set it yourself
await client.request({
  method: 'POST',
  url: '/payments',
  data: payment,
  idempotencyKey: key
});

// A key in customHeaders is also respected
await client.request({
  method: 'POST',
  url: '/payments',
  data: payment,
  customHeaders: { 'Idempotency-Key': key }
});
```

Handling the server's idempotency conflicts:

```typescript
import { isRequestInProgress, isIdempotencyKeyReused } from 'axly';

try {
  await client.request({
    method: 'POST',
    url: '/orders',
    data,
    idempotencyKey: key
  });
} catch (err) {
  if (isRequestInProgress(err)) {
    toast.info('Your order is still being processed…');
  } else if (isIdempotencyKeyReused(err)) {
    toast.warning(
      'An earlier attempt may have created this order. Please check before saving again.'
    );
  }
}
```

### Form-Owned Keys with useIdempotencyKey

A form that can be submitted several times needs one key per **record**, not per click. `useIdempotencyKey` reuses the key while nobody knows whether the write landed and mints a new one once someone does.

```tsx
import {
  useAxlyMutation,
  useIdempotencyKey,
  fingerprintBody,
  getErrorMessage
} from 'axly';

function NewOrderForm() {
  const idem = useIdempotencyKey({ persistKey: 'sales-order:new' }); // survives reloads
  const { mutateAsync, isPending } = useAxlyMutation({ client: apiClient });

  const submit = async (values: OrderInput) => {
    const key = idem.take(fingerprintBody(values)); // same content → same key
    try {
      await mutateAsync({
        method: 'POST',
        url: '/orders',
        data: values,
        idempotencyKey: key,
        retry: 3
      });
      idem.settle(); // success → next save gets a new key
      toast.success('Order saved');
    } catch (err) {
      idem.settle(err); // refusal → new key; no answer → keep it
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <OrderEditor onSubmit={submit} onReset={idem.reset} busy={isPending} />
  );
}
```

With a fingerprint, a kept key is only reused for the **same** content (files are compared by name, size and type), so editing the form after a failed attempt produces a new key.

### Client Events & Logging

```typescript
const offs = [
  client.on('request', ({ method, url }) => console.debug('→', method, url)),

  client.on('response', ({ method, url, status, durationMs }) =>
    metrics.timing('http', durationMs, { method, url, status })
  ),

  client.on(
    'error',
    ({ method, url, status, isNetworkError, pageTerminating, error }) => {
      if (pageTerminating) return; // aborted by navigation, not an outage
      if (isNetworkError) return offlineBanner.show();
      Sentry.captureException(error, { tags: { method, url, status } });
    }
  ),

  client.on('retry', ({ url, attempt, delayMs }) =>
    console.warn(`retry #${attempt} of ${url} in ${delayMs}ms`)
  ),

  client.on('refresh', ({ accessToken }) =>
    broadcast.postMessage({ accessToken })
  ),
  client.on('refreshFail', (err) => console.error('refresh failed', err)),
  client.on('unauthorized', (err) => console.warn('401 from', err.config?.url)),
  client.on('invalidate', () => console.debug('cache invalidated')),
  client.on('destroy', () => console.debug('client destroyed'))
];

// Later
offs.forEach((off) => off());
```

### Page Teardown Detection

When a page unloads, the browser aborts every in-flight request and Axios reports each as a network error. Axly tracks teardown (`pagehide`, reset on `pageshow` / visible) and sets `pageTerminating: true` on the `error` event so these are not reported as outages.

For a scripted navigation, mark it **before** navigating — sockets can die before `pagehide`:

```typescript
import { markPageTerminating, isPageTerminating } from 'axly';

function hardReload() {
  markPageTerminating();
  window.location.reload();
}

client.on('error', (e) => {
  if (e.pageTerminating || isPageTerminating()) return;
  reportError(e.error);
});
```

### Chunked Batches (Imports & Sync)

`runInChunks` sends a large list in sequential chunks with per-chunk retry, progress, a stop signal and a circuit breaker. Every chunk is reported (`fulfilled`, `rejected` or `skipped`), so you always know which items are left.

```typescript
import { runInChunks } from 'axly';

const controller = new AbortController();

const summary = await runInChunks({
  items: rows, // 10 000 rows
  chunkSize: 200,
  run: (chunk, { index, attempt, signal }) =>
    client.requestData({
      method: 'POST',
      url: '/contacts/import',
      data: { rows: chunk, batch: index },
      idempotencyKey: `import-${importId}-${index}`, // retry-safe
      signal
    }),
  retry: 3, // per chunk (default 3)
  retryDelay: (attempt) => 1000 * 2 ** attempt, // default 1s, 2s, 4s… max 15s
  shouldRetry: (error) => isNetworkError(error), // default: no response, 408, 429, 5xx
  maxConsecutiveFailures: 3, // stop when the API looks down
  signal: controller.signal, // stop between chunks
  abortInFlight: false, // true also aborts the running chunk
  onProgress: ({ processedItems, totalItems, failedChunks }) =>
    setProgress({ done: processedItems, total: totalItems, failedChunks }),
  onChunk: (outcome) => {
    if (outcome.status === 'rejected')
      console.warn('chunk failed', outcome.index, outcome.error);
  }
});

console.log(
  summary.fulfilled,
  summary.rejected,
  summary.skipped,
  summary.stoppedBy
);

// Items still to send (rejected or skipped)
const remaining = summary.chunks
  .filter((c) => c.status !== 'fulfilled')
  .flatMap((c) => c.items);

// Stop button
stopButton.onclick = () => controller.abort();
```

`ChunkOutcome` = `{ index, start, items, status, result?, error?, attempts }`; `stoppedBy` is `'abort'`, `'failures'` or `null`.

### Server Clock

Countdowns, OTP timers and "expires in" labels need the server's time, not a possibly wrong device clock:

```typescript
const client = createAxlyClient({ baseURL, trackServerTime: true });

await client.request({ method: 'GET', url: '/me' }); // any response with a `Date` header

const now = client.serverNow(); // server epoch ms
const offset = client.getServerTimeOffset(); // server − device, ms
const secondsLeft = Math.max(
  0,
  Math.round((otpExpiresAt - client.serverNow()) / 1000)
);
```

The offset is measured against the request midpoint, slow round trips (> 10 s) are ignored, and a better sample replaces a worse one. In browsers the server must expose `Date` via `Access-Control-Expose-Headers` for cross-origin APIs.

### Raw Axios Access

```typescript
// Raw axios options for one request
await client.request({
  method: 'GET',
  url: '/items',
  params: { ids: [1, 2, 3] },
  axiosOptions: {
    paramsSerializer: { indexes: null }, // ids=1&ids=2&ids=3
    maxRedirects: 0,
    validateStatus: (s) => s < 500
  }
});

// Instance defaults per config
createAxlyClient({
  baseURL,
  axiosConfig: {
    paramsSerializer: { indexes: null },
    maxContentLength: 50 * 1024 * 1024,
    adapter: 'fetch'
  }
});

// The instance itself
const axiosInstance = client.getInstance('default');
```

### Node.js Usage

```typescript
// server.ts — no React needed
import {
  createAxlyNodeClient,
  getErrorMessage,
  runInChunks
} from 'axly/client';

const github = createAxlyNodeClient({
  baseURL: 'https://api.github.com',
  token: process.env.GITHUB_TOKEN,
  headers: {
    'User-Agent': 'my-service',
    Accept: 'application/vnd.github+json'
  },
  timeout: 15_000,
  shouldRetry: (err) => !err.response || err.response.status >= 500
});

try {
  const repos = await github.requestData<Array<{ full_name: string }>>({
    method: 'GET',
    url: '/user/repos',
    params: { per_page: 100 },
    retry: 2
  });
  console.log(repos.map((r) => r.full_name));
} catch (err) {
  console.error(getErrorMessage(err));
}

// Downloading in Node: you get the Blob, nothing is saved automatically
import { writeFile } from 'node:fs/promises';
const { blob } = await github.download({ url: '/repos/owner/repo/zipball' });
await writeFile('repo.zip', Buffer.from(await blob.arrayBuffer()));

// Release resources in short-lived scripts / tests
github.destroy();
```

### Full Example: Production App Client

```typescript
// api/client.ts
import {
  createAxlyClient,
  createTimeoutPolicy,
  markPageTerminating
} from 'axly';
import { toast } from 'sonner';
import { auth } from './auth';

interface Envelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export const api = createAxlyClient(
  {
    default: {
      baseURL: import.meta.env.VITE_API_URL,
      multiToken: true,
      refreshEndpoint: '/auth/refresh',
      tokenCallbacks: {
        getAccessToken: () => auth.accessToken,
        setAccessToken: (t) => auth.setAccessToken(t),
        getRefreshToken: () => auth.refreshToken,
        setRefreshToken: (t) => auth.setRefreshToken(t)
      },
      onRefreshFail: () => auth.signOut(),
      onUnauthorized: async () => {
        await auth.signOut();
        markPageTerminating();
        window.location.assign('/login?expired=1');
      },
      headers: () => ({
        'X-Tenant-Id': auth.tenantId,
        'X-Timezone': Intl.DateTimeFormat().resolvedOptions().timeZone
      }),
      timeout: createTimeoutPolicy({
        read: 30_000,
        write: 60_000,
        transfer: 10 * 60_000
      }),
      idempotency: true,
      dedupeRequests: true,
      trackServerTime: true,
      unwrap: (body) => (body as Envelope<unknown>).data,
      toastHandler: (message, type) =>
        type === 'error' ? toast.error(message)
        : type === 'success' ? toast.success(message)
        : toast(message)
    },
    files: {
      baseURL: import.meta.env.VITE_FILES_URL,
      tokenCallbacks: { getAccessToken: () => auth.accessToken }
    }
  },
  { cacheMaxEntries: 1000 }
);

api.on('error', ({ error, pageTerminating, isNetworkError }) => {
  if (pageTerminating || isNetworkError) return;
  console.error(error);
});

// api/orders.ts
export const ordersApi = {
  list: (params: { page: number; status?: string }, signal?: AbortSignal) =>
    api.requestData<Order[]>({
      method: 'GET',
      url: '/orders',
      params,
      signal,
      cache: { ttl: 15_000, staleWhileRevalidate: 60_000 }
    }),
  get: (id: string) =>
    api.requestData<Order>({ method: 'GET', url: `/orders/${id}` }),
  create: (data: OrderInput) =>
    api.requestData<Order>({
      method: 'POST',
      url: '/orders',
      data,
      retry: 3,
      successToast: true,
      errorToast: true
    }),
  remove: async (id: string) => {
    await api.request({
      method: 'DELETE',
      url: `/orders/${id}`,
      errorToast: true
    });
    api.invalidate({ url: /\/orders/ });
  },
  invoice: (id: string) =>
    api.download({
      configId: 'files',
      url: `/invoices/${id}.pdf`,
      expectedType: 'application/pdf',
      errorToast: true
    })
};
```

---

## 📘 TypeScript

```typescript
import type {
  // Configuration
  AxlyConfig,
  AxlyClientOptions,
  TokenCallbacks,
  RefreshTokens,
  IdempotencyOptions,
  IdempotencyStorage,
  TimeoutPolicy,
  TimeoutContext,
  DynamicHeaders,
  HeaderValue,
  Unwrap,
  ToastHandler,
  ToastOptions,
  CustomToastMessageType,
  // Requests
  RequestOptions,
  DataRequestOptions,
  UploadOptions,
  DownloadOptions,
  DownloadResult,
  CacheOptions,
  InvalidateOptions,
  ContentType,
  RequestContext,
  AxlyRequestMeta,
  ShouldRetry,
  RetryDelay,
  // Client & state
  AxlyClient,
  AxlyRequestFn,
  AxlyRequestDataFn,
  StateData,
  StateUpdater,
  RequestStatus,
  // Events
  AxlyEventMap,
  AxlyRequestEvent,
  AxlyResponseEvent,
  AxlyErrorEvent,
  AxlyRetryEvent,
  // Hooks
  UseAxlyResult,
  AxlyQueryOptions,
  AxlyQueryResult,
  AxlyMutationOptions,
  AxlyMutationResult,
  IdempotencyKeyHandle,
  UseIdempotencyKeyOptions,
  // Utilities
  ErrorMessageOptions,
  FieldErrorOptions,
  TimeoutPolicyOptions,
  RunInChunksOptions,
  ChunkOutcome,
  ChunkProgress,
  ChunkRunInfo,
  ChunkRunSummary,
  ChunkStatus
} from 'axly';
```

### Typed responses and bodies

```typescript
interface CreateUser {
  name: string;
}
interface User extends CreateUser {
  id: number;
}

const res = await client.request<User, CreateUser>({
  method: 'POST',
  url: '/users',
  data: { name: 'Jane' } // checked against CreateUser
});
res.data.id; // number
```

### Typed config ids

```typescript
const client = createAxlyClient({
  default: { baseURL: 'https://api.example.com' },
  billing: { baseURL: 'https://billing.example.com' }
});
// AxlyClient<'default' | 'billing'>

type ApiClient = typeof client;
```

### Helpers that take a request function

`AxlyRequestFn` / `AxlyRequestDataFn` match both `client.request` and `useAxly().request`:

```typescript
import type { AxlyRequestDataFn } from 'axly';

export const fetchUsers = (requestData: AxlyRequestDataFn) =>
  requestData<User[]>({ method: 'GET', url: '/users' });

await fetchUsers(client.requestData); // outside React

function Users() {
  const { requestData, isLoading } = useAxly(client);
  useEffect(() => {
    void fetchUsers(requestData).then(setUsers); // with loading state
  }, [requestData]);
}
```

### axlyMeta on Axios configs

Axly augments Axios's `AxiosRequestConfig` with `axlyMeta?: AxlyRequestMeta`, so `config.axlyMeta` is typed in interceptors and on `err.config` without casts.

---

## 🚨 Migrating from v2 to v3

v3 keeps the high-level API (`createAxlyClient`, `useAxly`, `useAxlyQuery`, `useAxlyMutation`) but renames or consolidates a few methods.

| v2                                 | v3                                            |
| ---------------------------------- | --------------------------------------------- |
| `client.clearCache()`              | `client.invalidate()`                         |
| `client.clearCache('mainAPI')`     | `client.invalidate({ configId: 'mainAPI' })`  |
| `client.setAuthorizationHeader(t)` | `client.setAccessToken(t)` (storage + header) |
| `AxlyMutationOptions<T, D, C>`     | `AxlyMutationOptions<T, C>`                   |
| Retries any non-cancel error       | Retries network errors, 5xx, 408, 429 only    |
| `upload()` separate implementation | `upload()` wraps `request()` (retry, toasts…) |

- To restore v2 retry behavior, pass `shouldRetry: () => true` on the config or request.
- `useAxlyMutation<T, D, C>(...)` itself is unchanged — only the `AxlyMutationOptions` type dropped its middle generic.

**New in v3:** `authScheme`, `shouldRetry`, `retryDelay`, `cache.staleWhileRevalidate`, `cache.key`, `invalidate({ url, predicate })`, `requestData` + `unwrap`, `download`, dynamic `headers` and async `getAccessToken`, `timeout` policies, `onUnauthorized`, automatic idempotency and `useIdempotencyKey`, client events, `context` / `axlyMeta`, `trackServerTime`, error and field-error helpers, `runInChunks`, and the `axly/client` and `axly/react` entry points.

**Behavioral fixes:** cache keys are normalized (param order no longer matters), token refresh happens on the first `401`, and the cache sweep timer no longer keeps Node processes alive.

---

## ✅ Best Practices

- **Create one client per app** and share it via a module export or React context — never create clients inside components.
- **Name your main config `default`** (or set `defaultConfigId`) so most calls don't need `configId`.
- **Use `useAxlyQuery` for reads, `useAxlyMutation` for writes**, and `useAxly` when you need progress state, downloads or cancellation.
- **Set `unwrap` once** and use `requestData` instead of `res.data.data` everywhere.
- **Invalidate after mutations** (`client.invalidate({ url: '/users' })`) and `refetch()` affected queries.
- **Turn on `dedupeRequests`** for configs serving shared data (current user, feature flags).
- **Cache rarely-changing data** (`cache: { ttl, staleWhileRevalidate }`); use `refetchInterval` for live data.
- **Only retry writes with an idempotency key** — enable `idempotency` or use `idempotentRequest(key)`.
- **Prefer `tokenCallbacks`** to keep tokens in one source of truth; use `onUnauthorized` / `onRefreshFail` to send users to login.
- **Show `getErrorMessage(err)`** in toasts and map `getFieldErrors(err)` onto forms.
- **Ignore `pageTerminating` errors** in error reporting.
- **In Node.js without React, import from `axly/client`.**

---

## 🛠 Development

The project uses [Bun](https://bun.sh/) and TypeScript (`tsc` emits to `dist/`, no bundler).

```bash
bun install
bun run build           # compile to dist/
bun run watch           # compile in watch mode
bun run type-check      # type-check without emitting (tsc --noEmit)
bun run lint            # oxlint --fix
bun run prettier        # format all files
bun run prettier:check  # check formatting
```

```text
src/
├── index.ts              # root entry (client + hooks + types + utils)
├── client.ts             # createAxlyClient / createAxlyNodeClient  (axly/client)
├── types/index.ts        # public types
├── utils/                # errors, http/error helpers, files, idempotency, chunks, timeouts, page lifecycle
├── internal/             # cache, deduper, emitter, executor (retry/refresh), idempotency, request keys, server clock, token manager
└── react/                # useAxly, useAxlyQuery, useAxlyMutation, useIdempotencyKey  (axly/react)
```

A Husky pre-commit hook runs Prettier (via lint-staged), oxlint, and the TypeScript build. `prepublishOnly` rebuilds `dist/` before every `npm publish`, so a stale build is never published.

---

## 🤝 Contributing

Contributions are welcome! Open an issue or a pull request on [GitHub](https://github.com/Harshalkatakiya/axly).

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit your changes: `git commit -m 'Add my feature'`
4. Push the branch: `git push origin feature/my-feature`
5. Open a pull request

---

## 📄 License

MIT © [Harshal Katakiya](https://github.com/Harshalkatakiya)
