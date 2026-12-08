# Axly

<div align="center">

[![npm version](https://img.shields.io/npm/v/axly.svg)](https://www.npmjs.com/package/axly)
[![npm downloads](https://img.shields.io/npm/dm/axly.svg)](https://www.npmjs.com/package/axly)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

</div>

Axly is a powerful and flexible HTTP client library built on top of [Axios](https://axios-http.com/), designed for seamless API interactions in both browser and Node.js environments. It provides automatic token refreshing, retry with exponential backoff, upload/download progress tracking, request deduplication, response caching with stale-while-revalidate, toast notifications (browser-only), request cancellation, React hooks, and support for multiple API configurations in a single client.

---

## 📋 Table of Contents

- [Features](#-features)
- [Installation](#-installation)
- [Entry Points](#-entry-points)
- [Quick Start](#-quick-start)
- [Core Concepts](#-core-concepts)
  - [Single Configuration](#single-configuration)
  - [Multiple Configurations](#multiple-configurations)
  - [Request Lifecycle](#request-lifecycle)
- [API Reference](#-api-reference)
  - [createAxlyClient](#createaxlyclient)
  - [createAxlyNodeClient](#createaxlynodeclient)
  - [client.request](#clientrequest)
  - [client.upload](#clientupload)
  - [Token & Header Methods](#token--header-methods)
  - [client.invalidate](#clientinvalidate)
  - [Other Client Methods](#other-client-methods)
  - [useAxly](#useaxly)
  - [useAxlyQuery](#useaxlyquery)
  - [useAxlyMutation](#useaxlymutation)
  - [Error Classes](#error-classes)
  - [Utilities](#utilities)
- [Usage Guides](#-usage-guides)
  - [Basic Requests](#basic-requests)
  - [Authentication & Automatic Token Refresh](#authentication--automatic-token-refresh)
  - [Token Callbacks](#token-callbacks)
  - [Custom Auth Scheme](#custom-auth-scheme)
  - [Retry Logic](#retry-logic)
  - [Request Deduplication](#request-deduplication)
  - [Response Caching](#response-caching)
  - [Progress Tracking](#progress-tracking)
  - [File Upload](#file-upload)
  - [Request Cancellation](#request-cancellation)
  - [Toast Notifications](#toast-notifications)
  - [Error Handling](#error-handling)
  - [Interceptors](#interceptors)
  - [Node.js Usage](#nodejs-usage)
- [Advanced Features (v3.1)](#-advanced-features-v31)
  - [Typed Multi-Config Clients](#typed-multi-config-clients)
  - [Dynamic Auth, Headers & Timeouts](#dynamic-auth-headers--timeouts)
  - [Automatic Idempotency](#automatic-idempotency)
  - [Handling 401s](#handling-401s)
  - [Client Events](#client-events)
  - [Error Messages & Helpers](#error-messages--helpers)
  - [File Downloads](#file-downloads)
  - [Cancellation with External Signals](#cancellation-with-external-signals)
  - [Per-Request Context](#per-request-context)
  - [requestData & Response Unwrapping](#requestdata--response-unwrapping)
  - [Timeout Policies](#timeout-policies)
  - [Chunked Batches (Imports & Sync)](#chunked-batches-imports--sync)
  - [Server Clock](#server-clock)
  - [Render-Efficient useAxly](#render-efficient-useaxly)
  - [Full Example: Production App Client](#full-example-production-app-client)
- [TypeScript](#-typescript)
- [Migrating from v2 to v3](#-migrating-from-v2-to-v3)
- [Best Practices](#-best-practices)
- [Development](#-development)
- [Contributing](#-contributing)
- [License](#-license)

---

## ✨ Features

- **🔌 Axios Integration** — Every config gets its own Axios instance with full interceptor support
- **🔀 Multiple Configurations** — Several APIs (base URLs, auth setups) behind one client, selected per request with a typed `configId`
- **⚛️ React Hooks** — `useAxly`, `useAxlyQuery`, and `useAxlyMutation`
- **🔐 Token Management** — Single-token or access + refresh token modes, with automatic refresh on `401`
- **🔄 Smart Retries** — Exponential backoff with jitter; retries only transient failures by default, customizable via `shouldRetry`
- **♻️ Request Deduplication** — Identical concurrent `GET` requests share one network call
- **💾 Response Caching** — TTL-based `GET` caching with optional stale-while-revalidate and pattern-based invalidation
- **📊 Progress Tracking** — Throttled upload and download progress (fires only when the percentage changes)
- **🎨 Toast Notifications** — Plug in any toast library; messages are HTML-stripped (browser-only)
- **❌ Request Cancellation** — `AbortController`-based, including during retry back-off
- **📁 File Uploads** — `upload()` helper for `FormData` with automatic multipart boundary
- **⚠️ Typed Errors** — `RequestError`, `AuthError`, and `CancelledError`
- **🖥️ Node.js Support** — React-free `axly/client` entry and `createAxlyNodeClient`
- **📘 TypeScript** — Written in strict TypeScript with full generics; config maps infer typed `configId`s without casts
- **🛡️ Automatic Idempotency** — `Idempotency-Key` on every write, kept across lost responses, persisted across reloads, identical in-flight writes coalesced
- **🔑 Dynamic Auth & Headers** — Token getter and header function read on every request; single-flight `onUnauthorized`
- **⏱️ Timeout Policies** — Per-request timeout functions (e.g. a short ceiling for JSON reads only)
- **📡 Client Events** — `request`, `response`, `error`, `retry`, `refresh`, `unauthorized`, `invalidate` with timing — for logging, breadcrumbs and error reporting
- **📥 Downloads** — `download()` validates the file type, reads JSON error bodies, and saves using the server's file name
- **⚡ Render-Efficient Hooks** — `useAxly` re-renders only for the state fields a component actually reads
- **📦 `requestData` + `unwrap`** — Resolve straight to the payload (`res.data.data` once per config, not per call)
- **🧾 Form Field Errors** — `getFieldErrors` maps Zod / express-validator / Laravel envelopes to `items[0].qty`-style field names
- **🧱 Chunked Batches** — `runInChunks` for imports and sync uploads: per-chunk retry, stop signal, circuit breaker, progress
- **🔒 Stale-Token Guard** — A 401 for a token that is no longer current never signs the new session out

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

- Axly is **ESM-only** (`"type": "module"`, `import` exports only). Use `import`, not `require`.
- `axios` is installed automatically as a dependency.
- `react` (`>=19.3.1`) is an **optional** peer dependency, needed only for the hooks.

---

## 🧭 Entry Points

| Import path   | Contains                                                                | Needs React? |
| ------------- | ----------------------------------------------------------------------- | ------------ |
| `axly`        | Everything: clients, hooks, types, error classes, utilities             | Yes          |
| `axly/client` | `createAxlyClient`, `createAxlyNodeClient`                              | No           |
| `axly/react`  | `useAxly` (named and default export), `useAxlyQuery`, `useAxlyMutation` | Yes          |

> The root `axly` entry re-exports the React hooks, so it imports `react` at load time. In a Node.js project **without React installed**, import the client from `axly/client` (see [Node.js Usage](#nodejs-usage)). Type-only imports (`import type { ... } from 'axly'`) are always safe because they are erased at compile time.

---

## 🚀 Quick Start

### 1. Create a client

```typescript
// apiClient.ts
import { createAxlyClient } from 'axly';

const apiClient = createAxlyClient({
  baseURL: 'https://api.example.com',
  token: localStorage.getItem('authToken'),
  toastHandler: (message, type) => console.log(`[${type}]`, message)
});

export default apiClient;
```

### 2. Fetch data with `useAxlyQuery`

```tsx
import { useAxlyQuery } from 'axly';
import apiClient from './apiClient';

interface User {
  id: number;
  name: string;
}

const UserList = () => {
  const { data, isLoading, error, refetch } = useAxlyQuery<User[]>({
    client: apiClient,
    request: { method: 'GET', url: '/users' }
  });

  if (isLoading && !data) return <p>Loading...</p>;
  if (error) return <p>Error: {error.message}</p>;

  return (
    <>
      <button onClick={() => refetch()}>Reload</button>
      <ul>
        {data?.data.map((u) => (
          <li key={u.id}>{u.name}</li>
        ))}
      </ul>
    </>
  );
};
```

### 3. Write data with `useAxlyMutation`

```tsx
import { useAxlyMutation } from 'axly';
import apiClient from './apiClient';

const CreateUser = () => {
  const { mutate, isPending } = useAxlyMutation({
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
          data: { name: 'Jane Doe' },
          successToast: true
        })
      }>
      {isPending ? 'Creating...' : 'Create User'}
    </button>
  );
};
```

### 4. Or call the client directly

```typescript
const { data } = await apiClient.request<User[]>({
  method: 'GET',
  url: '/users'
});
```

---

## 🎯 Core Concepts

### Single Configuration

Pass a single `AxlyConfig` object. Internally it is registered under the config id `'default'`.

```typescript
import { createAxlyClient } from 'axly';

const apiClient = createAxlyClient({
  baseURL: 'https://api.example.com',
  token: 'your-jwt-token'
});
```

### Multiple Configurations

Pass an object whose values are `AxlyConfig`s. Each key becomes a `configId`, and TypeScript narrows `configId` to those keys.

```typescript
import { createAxlyClient } from 'axly';

const client = createAxlyClient({
  default: {
    baseURL: 'https://api.example.com',
    multiToken: true,
    accessToken: localStorage.getItem('accessToken'),
    refreshToken: localStorage.getItem('refreshToken'),
    refreshEndpoint: '/auth/refresh'
  },
  publicAPI: {
    baseURL: 'https://public.example.com'
  }
});

await client.request({ method: 'GET', url: '/me' }); // uses 'default'
await client.request({ method: 'GET', url: '/news', configId: 'publicAPI' });
```

> ⚠️ When `configId` is omitted, Axly uses `'default'`. If your config map has **no** `default` key, you must pass `configId` on every call (including `setAccessToken`, `setRefreshToken`, `setDefaultHeader`, `clearDefaultHeader`), otherwise Axly throws `Error: Config default not found`.

A client is detected as a single config when the object has a string `baseURL` property; otherwise it is treated as a config map.

### Request Lifecycle

For every `client.request()` call, Axly:

1. Resolves the config (`configId`, default `'default'`).
2. For `GET` with `cache` enabled: returns a fresh cached response, or a stale one while refreshing in the background.
3. For `GET` with dedupe enabled: returns the in-flight promise for an identical request, if any.
4. Creates an `AbortController` (if `cancelable`) and reports `loading` state through the optional `stateUpdater`.
5. Builds the Axios config (headers, `Content-Type`, progress listeners, signal) and attaches the `Authorization` header from the current token.
6. Executes the request with retry + back-off. On the first `401` in multi-token mode, refreshes the tokens and replays the request.
7. On success: reports `success` state, shows the success toast, and stores the response in the cache.
8. On failure: reports `error` state, shows the error toast, calls `errorHandler`, and throws a typed error.

---

## 📚 API Reference

### createAxlyClient

```typescript
createAxlyClient<ConfigMap>(config: AxlyConfig | ConfigMap): AxlyClient<keyof ConfigMap>
```

Creates a client with one or more configurations.

#### `AxlyConfig`

| Option                 | Type                                                 | Default    | Description                                                                                   |
| ---------------------- | ---------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------- |
| `baseURL`              | `string`                                             | —          | Base URL for all requests of this config **(required)**                                       |
| `token`                | `string \| null`                                     | —          | Auth token in single-token mode (`multiToken` off)                                            |
| `multiToken`           | `boolean`                                            | `false`    | Enable access + refresh token mode                                                            |
| `accessToken`          | `string \| null`                                     | —          | Initial access token (multi-token mode)                                                       |
| `refreshToken`         | `string \| null`                                     | —          | Initial refresh token (multi-token mode)                                                      |
| `refreshEndpoint`      | `string`                                             | —          | Endpoint called with `POST { refreshToken }` on a `401`. Required for automatic refresh       |
| `refreshTimeout`       | `number`                                             | `10000`    | Timeout (ms) for the refresh request                                                          |
| `authScheme`           | `string \| null`                                     | `'Bearer'` | Prefix in the `Authorization` header. `null` or `''` sends the token raw                      |
| `tokenCallbacks`       | `TokenCallbacks`                                     | —          | Read/write tokens from your own storage (multi-token mode)                                    |
| `onRefresh`            | `(tokens: RefreshTokens) => void`                    | —          | Called after a successful token refresh                                                       |
| `onRefreshFail`        | `(err: Error) => void`                               | —          | Called when token refresh fails                                                               |
| `requestInterceptors`  | `Array<(config) => config \| Promise<config>>`       | —          | Axios request interceptors for this config's instance                                         |
| `responseInterceptors` | `Array<(response) => response \| Promise<response>>` | —          | Axios response interceptors for this config's instance                                        |
| `errorHandler`         | `(err: AxiosError) => AxiosResponse \| Promise<...>` | —          | Called on Axios errors. Return a response to recover; throw to fall through to `RequestError` |
| `toastHandler`         | `ToastHandler`                                       | —          | Toast function used by `successToast` / `errorToast` (browser-only)                           |
| `dedupeRequests`       | `boolean`                                            | `false`    | Deduplicate identical concurrent `GET` requests for this config                               |
| `shouldRetry`          | `(err: AxiosError, attempt: number) => boolean`      | —          | Retry predicate. Default retries network errors, 5xx, 408 and 429                             |

---

### createAxlyNodeClient

```typescript
createAxlyNodeClient<ConfigMap>(config: AxlyConfig | ConfigMap): AxlyClient<keyof ConfigMap>
```

Same as `createAxlyClient`, but removes `toastHandler` from every config. (Toasts are also disabled automatically whenever Axly is not running in a browser.)

---

### client.request

```typescript
client.request<T = unknown, D = unknown>(
  options: RequestOptions<D, C>,
  stateUpdater?: (update: Partial<StateData> | ((prev: StateData) => StateData)) => void
): Promise<AxiosResponse<T>>
```

`T` is the response body type, `D` the request body type. The optional `stateUpdater` receives loading/progress/abort-controller updates (this is what `useAxly` uses internally).

#### `RequestOptions`

| Option                        | Type                                          | Default                                 | Description                                                                        |
| ----------------------------- | --------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------- |
| `method`                      | `AxiosRequestConfig['method']`                | —                                       | HTTP method **(required)**                                                         |
| `url`                         | `string`                                      | —                                       | Endpoint URL, relative to `baseURL` **(required)**                                 |
| `data`                        | `D`                                           | —                                       | Request body                                                                       |
| `params`                      | `Record<string, string \| number \| boolean>` | —                                       | Query parameters                                                                   |
| `contentType`                 | `ContentType`                                 | `'application/json'`                    | `Content-Type` header. Not set when `data` is `FormData` (Axios adds the boundary) |
| `customHeaders`               | `Record<string, string>`                      | —                                       | Extra headers for this request                                                     |
| `responseType`                | `AxiosRequestConfig['responseType']`          | `'json'`                                | Axios response type (`'blob'`, `'arraybuffer'`, `'text'`, …)                       |
| `baseURL`                     | `string`                                      | config `baseURL`                        | Override the base URL for this request                                             |
| `timeout`                     | `number`                                      | `100000`                                | Request timeout (ms)                                                               |
| `configId`                    | `C`                                           | `'default'`                             | Which config to use                                                                |
| `retry`                       | `number`                                      | `0`                                     | Extra attempts after the first failure                                             |
| `shouldRetry`                 | `ShouldRetry`                                 | config / built-in                       | Per-request retry predicate                                                        |
| `cancelable`                  | `boolean`                                     | `false`                                 | Create an `AbortController` for this request                                       |
| `onCancel`                    | `() => void`                                  | —                                       | Called when the request is aborted                                                 |
| `dedupe`                      | `boolean`                                     | `false`                                 | Deduplicate this `GET` with identical in-flight requests                           |
| `cache`                       | `boolean \| CacheOptions`                     | `false`                                 | Cache this `GET`. `true` = 5 min TTL; `{ ttl?, staleWhileRevalidate? }` in ms      |
| `onUploadProgress`            | `(percent: number) => void`                   | —                                       | Upload progress (0–100)                                                            |
| `onDownloadProgress`          | `(percent: number) => void`                   | —                                       | Download progress (0–100)                                                          |
| `toastHandler`                | `ToastHandler`                                | config `toastHandler`                   | Per-request toast handler                                                          |
| `successToast`                | `boolean`                                     | `false`                                 | Show a toast on success                                                            |
| `errorToast`                  | `boolean`                                     | `false`                                 | Show a toast on error                                                              |
| `customToastMessage`          | `string`                                      | `response.data.message`                 | Success toast text                                                                 |
| `customToastMessageType`      | `CustomToastMessageType`                      | `'success'`                             | Type passed to the toast handler on success                                        |
| `customErrorToastMessage`     | `string`                                      | error `message` / `'An error occurred'` | Error toast text                                                                   |
| `customErrorToastMessageType` | `CustomToastMessageType`                      | `'error'`                               | Type passed to the toast handler on error                                          |

#### `StateData` (passed to `stateUpdater`)

```typescript
type StateData = {
  isLoading: boolean;
  status: 'idle' | 'loading' | 'success' | 'error';
  uploadProgress: number; // 0–100
  downloadProgress: number; // 0–100
  abortController?: AbortController | null;
};
```

---

### client.upload

```typescript
client.upload<T = unknown>(url: string, formData: FormData, opts?: UploadOptions<C>): Promise<AxiosResponse<T>>
```

A thin wrapper around `request()` that sends `POST url` with `formData` as the body. It inherits retry, toasts, cancellation, and progress tracking. `Content-Type` is not set explicitly — Axios sets `multipart/form-data; boundary=...` automatically.

#### `UploadOptions`

| Option                        | Type                        | Default     | Description                        |
| ----------------------------- | --------------------------- | ----------- | ---------------------------------- |
| `headers`                     | `Record<string, string>`    | —           | Extra request headers              |
| `timeout`                     | `number`                    | `120000`    | Request timeout (ms)               |
| `onUploadProgress`            | `(percent: number) => void` | —           | Upload progress callback           |
| `onDownloadProgress`          | `(percent: number) => void` | —           | Download progress callback         |
| `baseURL`                     | `string`                    | —           | Override the base URL              |
| `cancelable`                  | `boolean`                   | `false`     | Enable abort via `AbortController` |
| `onCancel`                    | `() => void`                | —           | Called when the upload is aborted  |
| `configId`                    | `C`                         | `'default'` | Which config to use                |
| `retry`                       | `number`                    | `0`         | Retry attempts                     |
| `shouldRetry`                 | `ShouldRetry`               | —           | Custom retry predicate             |
| `toastHandler`                | `ToastHandler`              | —           | Override the toast handler         |
| `successToast`                | `boolean`                   | `false`     | Show success toast                 |
| `errorToast`                  | `boolean`                   | `false`     | Show error toast                   |
| `customToastMessage`          | `string`                    | —           | Success toast text                 |
| `customToastMessageType`      | `CustomToastMessageType`    | `'success'` | Success toast type                 |
| `customErrorToastMessage`     | `string`                    | —           | Error toast text                   |
| `customErrorToastMessageType` | `CustomToastMessageType`    | `'error'`   | Error toast type                   |

---

### Token & Header Methods

```typescript
client.setAccessToken(token: string | null, configId?: C): void
client.setRefreshToken(token: string | null, configId?: C): void
client.setDefaultHeader(name: string, value: string | number | boolean, configId?: C): void
client.clearDefaultHeader(name: string, configId?: C): void
```

- **`setAccessToken`** — Stores the token (`token` in single-token mode; `tokenCallbacks.setAccessToken` or `accessToken` in multi-token mode) **and** updates the instance's default `Authorization` header. Pass `null` to log out.
- **`setRefreshToken`** — Stores the refresh token via `tokenCallbacks.setRefreshToken` or the in-memory `refreshToken`.
- **`setDefaultHeader` / `clearDefaultHeader`** — Add or remove a header sent with every request of that config.

```typescript
client.setAccessToken('new-token');
client.setAccessToken(null); // remove Authorization header
client.setDefaultHeader('Accept-Language', 'en-US');
client.clearDefaultHeader('Accept-Language');
client.setDefaultHeader('X-Tenant', 'acme', 'publicAPI');
```

---

### client.invalidate

```typescript
client.invalidate(options?: { configId?: C; url?: string | RegExp; predicate?: (key: string) => boolean }): void
```

Clears cached responses **and** forgets matching in-flight dedupe entries (the requests themselves keep running; later calls simply start a new request).

```typescript
client.invalidate(); // everything, all configs
client.invalidate({ configId: 'publicAPI' }); // one config
client.invalidate({ url: '/users' }); // '/users', '/users/42', '/users?…' …
client.invalidate({ url: /\/users\/\d+/ }); // regex tested against the cache key
client.invalidate({ predicate: (key) => key.includes('"page":1') });
client.invalidate({ configId: 'default', url: '/users' }); // fields combine with AND
```

Cache keys have the shape:

```text
METHOD:configId:url:{sorted params JSON}:{sorted customHeaders JSON}
e.g.  GET:default:/users:{"limit":20,"page":1}:{}
```

A string `url` matches keys whose URL **starts with** that string. A `RegExp` and `predicate` receive the full key.

---

### Other Client Methods

```typescript
client.cancelRequest(controller?: AbortController | null): void // aborts the given controller
client.on(event: string, handler: (...args: unknown[]) => void): () => void // returns an unsubscribe fn
client.destroy(): void
```

- **`on`** — Subscribes to client events. Currently the client emits **`'destroy'`**.
- **`destroy`** — Clears the cache (and its sweep timer), dedupe map, pending refresh state and all configs, emits `'destroy'`, then removes all listeners. The client cannot be used after this.

---

### useAxly

```typescript
const {
  request,
  cancelRequest,
  isLoading,
  status,
  uploadProgress,
  downloadProgress,
  abortController
} = useAxly(client);
```

General-purpose hook for imperative requests with loading and progress state. `request` has the same signature as `client.request` (without the `stateUpdater` argument) and is stable across renders.

| Return value       | Type                                           | Description                                                             |
| ------------------ | ---------------------------------------------- | ----------------------------------------------------------------------- |
| `request`          | `<T, D>(options) => Promise<AxiosResponse<T>>` | Make a request and track its state                                      |
| `cancelRequest`    | `() => void`                                   | Abort the current request (only if it was sent with `cancelable: true`) |
| `isLoading`        | `boolean`                                      | `true` while a request is in flight                                     |
| `status`           | `RequestStatus`                                | `'idle' \| 'loading' \| 'success' \| 'error'`                           |
| `uploadProgress`   | `number`                                       | 0–100                                                                   |
| `downloadProgress` | `number`                                       | 0–100                                                                   |
| `abortController`  | `AbortController \| null \| undefined`         | Controller of the current cancelable request                            |

State updates after unmount are ignored. Responses served from the cache, or by joining a deduplicated in-flight request, return immediately without changing the hook state.

---

### useAxlyQuery

```typescript
const { data, error, status, isLoading, isFetching, refetch } = useAxlyQuery<
  T,
  D,
  C
>({
  client,
  request: { method: 'GET', url: '/users' },
  enabled: true,
  refetchOnMount: true,
  refetchInterval: 30_000,
  onSuccess: (response) => {},
  onError: (error) => {}
});
```

Declarative data fetching. Fetches on mount, can poll on an interval, and exposes `refetch`.

#### useAxlyQuery Options

| Option            | Type                              | Default | Description                                                         |
| ----------------- | --------------------------------- | ------- | ------------------------------------------------------------------- |
| `client`          | `AxlyClient<C>`                   | —       | Axly client **(required)**                                          |
| `request`         | `RequestOptions<D, C>`            | —       | Request to run **(required)**                                       |
| `enabled`         | `boolean`                         | `true`  | When `false`, no automatic fetch or polling (`refetch` still works) |
| `refetchOnMount`  | `boolean`                         | `true`  | Fetch when the component mounts / when `enabled` becomes `true`     |
| `refetchInterval` | `number \| false`                 | `false` | Poll every _n_ ms                                                   |
| `onSuccess`       | `(res: AxiosResponse<T>) => void` | —       | Called after each successful fetch                                  |
| `onError`         | `(err: Error) => void`            | —       | Called after each failed fetch                                      |

#### useAxlyQuery Returns

| Property     | Type                       | Description                                                |
| ------------ | -------------------------- | ---------------------------------------------------------- |
| `data`       | `AxiosResponse<T> \| null` | Last successful response (kept while refetching)           |
| `error`      | `Error \| null`            | Last error (cleared on the next success)                   |
| `status`     | `RequestStatus`            | `'idle' \| 'loading' \| 'success' \| 'error'`              |
| `isLoading`  | `boolean`                  | `true` while any fetch is running (`status === 'loading'`) |
| `isFetching` | `boolean`                  | `true` while any fetch is running                          |
| `refetch`    | `() => Promise<void>`      | Run the request again; never throws (errors go to `error`) |

Notes:

- The latest `request`, `onSuccess`, and `onError` values are always used, but **changing `request` does not trigger a fetch by itself**. Call `refetch()` when your inputs change, or remount the component with a React `key`:

  ```tsx
  const query = useAxlyQuery({
    client,
    request: { method: 'GET', url: `/users/${id}` }
  });
  useEffect(() => {
    void query.refetch();
  }, [id]);
  // or: <UserDetails key={id} id={id} />
  ```

- If fetches overlap (e.g. polling + manual refetch), only the newest result is applied.
- Combine with `cache` / `dedupe` in `request` to share data across components.

---

### useAxlyMutation

```typescript
const { mutate, mutateAsync, isPending, data, error, status, reset } =
  useAxlyMutation<T, D, C>({
    client,
    onSuccess: (response) => {},
    onError: (error) => {},
    onSettled: (response, error) => {}
  });
```

For writes (`POST`, `PUT`, `PATCH`, `DELETE`). Request options are passed when you call `mutate` / `mutateAsync`.

#### useAxlyMutation Options

| Option      | Type                                                          | Description                   |
| ----------- | ------------------------------------------------------------- | ----------------------------- |
| `client`    | `AxlyClient<C>`                                               | Axly client **(required)**    |
| `onSuccess` | `(res: AxiosResponse<T>) => void`                             | Called on success             |
| `onError`   | `(err: Error) => void`                                        | Called on error               |
| `onSettled` | `(res: AxiosResponse<T> \| null, err: Error \| null) => void` | Called after success or error |

#### useAxlyMutation Returns

| Property      | Type                                                           | Description                                   |
| ------------- | -------------------------------------------------------------- | --------------------------------------------- |
| `mutate`      | `(options: RequestOptions<D, C>) => void`                      | Fire-and-forget; errors are stored in `error` |
| `mutateAsync` | `(options: RequestOptions<D, C>) => Promise<AxiosResponse<T>>` | Returns the response; rethrows errors         |
| `isPending`   | `boolean`                                                      | `true` while the mutation is running          |
| `data`        | `AxiosResponse<T> \| null`                                     | Last successful response                      |
| `error`       | `Error \| null`                                                | Last error                                    |
| `status`      | `RequestStatus`                                                | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `reset`       | `() => void`                                                   | Reset `data`, `error`, and `status` to idle   |

```tsx
const { mutateAsync } = useAxlyMutation<User, CreateUserPayload>({ client });

const handleSubmit = async (values: CreateUserPayload) => {
  try {
    const { data: user } = await mutateAsync({
      method: 'POST',
      url: '/users',
      data: values
    });
    navigate(`/users/${user.id}`);
  } catch {
    // error is also available as `error`
  }
};
```

---

### Error Classes

| Class            | Thrown when                                                                                                           |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- |
| `RequestError`   | The request failed (after retries) and `errorHandler` did not recover it                                              |
| `AuthError`      | Automatic token refresh failed (missing refresh token, refresh call failed, no `accessToken` in the refresh response) |
| `CancelledError` | The request was aborted, including during a retry back-off delay                                                      |

```typescript
class RequestError extends Error {
  name: 'RequestError';
  original?: unknown; // the original AxiosError / Error
  response?: AxiosResponse | null; // the error response, if the server answered
  code?: string | number | null; // Axios error code, e.g. 'ERR_BAD_RESPONSE', 'ECONNABORTED'
}
class AuthError extends Error {} // name: 'AuthError'
class CancelledError extends Error {} // name: 'CancelledError', message: 'Request cancelled'
```

> Use `err.response?.status` for the HTTP status code — `err.code` is the Axios error code.

---

### Utilities

These helpers are exported from `axly`:

| Export                                               | Description                                                                     |
| ---------------------------------------------------- | ------------------------------------------------------------------------------- |
| `delay(ms, signal?)`                                 | Promise that resolves after `ms`; rejects early if `signal` aborts              |
| `exponentialBackoffWithJitter(attempt, base?, cap?)` | `min(cap, base * 2^attempt) + random(0..base)` ms (`base = 500`, `cap = 30000`) |
| `isObject(value)`                                    | Type guard for non-null objects                                                 |
| `hasMessageInResponse(data)`                         | Type guard for `{ message: string }`                                            |
| `isBrowser`                                          | `true` when `window` and `window.document` exist                                |
| `sanitizeToastMessage(message)`                      | Strips HTML tags and trims the string                                           |

---

## 💡 Usage Guides

### Basic Requests

```typescript
// GET
const { data: users } = await client.request<User[]>({
  method: 'GET',
  url: '/users'
});

// GET with query params → /users?page=1&limit=20
await client.request({
  method: 'GET',
  url: '/users',
  params: { page: 1, limit: 20 }
});

// POST (JSON by default)
await client.request<User, CreateUserPayload>({
  method: 'POST',
  url: '/users',
  data: { name: 'Jane', email: 'jane@example.com' }
});

// Form-encoded body
await client.request({
  method: 'POST',
  url: '/login',
  data: new URLSearchParams({ user: 'jane', pass: 'secret' }),
  contentType: 'application/x-www-form-urlencoded'
});

// Binary download
const { data: blob } = await client.request<Blob>({
  method: 'GET',
  url: '/report.pdf',
  responseType: 'blob'
});
```

### Authentication & Automatic Token Refresh

**Single-token mode** — the token is sent as `Authorization: Bearer <token>`:

```typescript
const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  token: localStorage.getItem('token')
});

// after login / logout
client.setAccessToken(newToken);
client.setAccessToken(null);
```

**Multi-token mode** — access + refresh tokens with automatic refresh:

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
    window.location.href = '/login';
  }
});
```

When a request returns **`401`** and both `multiToken` and `refreshEndpoint` are set, Axly:

1. Sends `POST {refreshEndpoint}` with body `{ refreshToken }` (through the same Axios instance, so your interceptors run).
2. Expects a response body of `{ accessToken: string; refreshToken?: string }`. If `refreshToken` is missing, the old one is kept.
3. Stores the new tokens (via `tokenCallbacks` or in memory), updates the default `Authorization` header, and calls `onRefresh`.
4. Replays the original request with the new token. The retry budget starts over after a successful refresh.

Concurrent `401`s share a **single** refresh call. Refresh is attempted at most once per request, so a second `401` after refreshing is treated as a normal error. If refresh fails, `onRefreshFail` is called and the request rejects with `AuthError`.

### Token Callbacks

Use `tokenCallbacks` to keep tokens in your own store (localStorage, cookies, Redux, Zustand, …). In multi-token mode, `getAccessToken` is read on **every** request, so the header is always current.

```typescript
import { useAuthStore } from './store';

const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  multiToken: true,
  refreshEndpoint: '/auth/refresh',
  tokenCallbacks: {
    getAccessToken: () => useAuthStore.getState().accessToken,
    setAccessToken: (t) => useAuthStore.getState().setAccessToken(t),
    getRefreshToken: () => useAuthStore.getState().refreshToken,
    setRefreshToken: (t) => useAuthStore.getState().setRefreshToken(t)
  }
});
```

```typescript
interface TokenCallbacks {
  getAccessToken?: () => string | null | undefined;
  setAccessToken?: (token: string | null) => void;
  getRefreshToken?: () => string | null | undefined;
  setRefreshToken?: (token: string | null) => void;
}
```

> `tokenCallbacks` are used in multi-token mode. In single-token mode the `token` option (updated by `setAccessToken`) is used.

### Custom Auth Scheme

```typescript
// Authorization: Bearer abc123 (default)
createAxlyClient({ baseURL: 'https://api.example.com', token: 'abc123' });

// Authorization: token abc123
createAxlyClient({
  baseURL: 'https://api.github.com',
  token: 'abc123',
  authScheme: 'token'
});

// Authorization: abc123
createAxlyClient({
  baseURL: 'https://api.example.com',
  token: 'abc123',
  authScheme: null
});
```

`authScheme` applies to the initial header, `setAccessToken`, and headers written after an automatic refresh.

### Retry Logic

`retry` is the number of **extra** attempts (default `0`). Between attempts Axly waits `exponentialBackoffWithJitter(attempt)`:

| Retry # | Delay             |
| ------- | ----------------- |
| 1       | 500 – 1000 ms     |
| 2       | 1000 – 1500 ms    |
| 3       | 2000 – 2500 ms    |
| …       | capped at ~30.5 s |

```typescript
await client.request({ method: 'GET', url: '/unstable', retry: 3 });
```

By default only transient failures are retried:

- network / timeout errors (`ERR_NETWORK`, `ECONNABORTED`, `ETIMEDOUT`, or no response at all)
- HTTP `5xx`, `408`, and `429`

Override with `shouldRetry(error, attempt)` — `attempt` starts at `0`. **Precedence:** request `shouldRetry` › config `shouldRetry` › built-in default.

```typescript
// Per request: only retry 503
await client.request({
  method: 'GET',
  url: '/flaky',
  retry: 5,
  shouldRetry: (err) => err.response?.status === 503
});

// Per config: retry everything except 4xx
const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  shouldRetry: (err) => {
    const status = err.response?.status;
    return !(status != null && status >= 400 && status < 500);
  }
});
```

Cancelling the request during a back-off delay stops immediately with `CancelledError`.

### Request Deduplication

Identical concurrent `GET` requests (same config, method, URL, params, and custom headers) share one network call. Only `GET` requests are deduplicated.

```typescript
// For every GET of a config
const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  dedupeRequests: true
});

// Or per request
const [a, b] = await Promise.all([
  client.request({ method: 'GET', url: '/me', dedupe: true }),
  client.request({ method: 'GET', url: '/me', dedupe: true })
]); // one network request, same response
```

### Response Caching

Only `GET` responses are cached. The cache lives in memory, per client.

```typescript
// Default TTL: 5 minutes
await client.request({ method: 'GET', url: '/settings', cache: true });

// Custom TTL
await client.request({
  method: 'GET',
  url: '/settings',
  cache: { ttl: 30_000 }
});

// Cache + dedupe
await client.request({
  method: 'GET',
  url: '/settings',
  cache: { ttl: 60_000 },
  dedupe: true
});
```

#### Stale-While-Revalidate

```typescript
// Fresh for 60 s, then served stale for up to 5 more minutes while refreshing
await client.request({
  method: 'GET',
  url: '/settings',
  cache: { ttl: 60_000, staleWhileRevalidate: 300_000 }
});
```

| Entry age                      | Result                                                         |
| ------------------------------ | -------------------------------------------------------------- |
| `< ttl`                        | Cached response returned (fresh)                               |
| `< ttl + staleWhileRevalidate` | Cached response returned **and** one background refresh starts |
| older / no entry               | Normal network request                                         |

Background refreshes run at most once per cache key at a time, never show toasts, and swallow errors. Expired entries are swept every 60 s; the sweep timer only runs while the cache has entries and is `unref()`'d, so it never keeps a Node process alive.

#### Invalidate after writes

```typescript
await client.request({
  method: 'PATCH',
  url: '/users/42',
  data: { name: 'Jane' }
});
client.invalidate({ url: '/users' }); // drops '/users' and '/users/42' entries
```

See [`client.invalidate`](#clientinvalidate) for all matchers.

### Progress Tracking

Progress callbacks fire only when the rounded percentage changes, so large transfers do not flood React with re-renders.

```tsx
const { request, downloadProgress } = useAxly(client);

const download = () =>
  request<Blob>({
    method: 'GET',
    url: '/large-file',
    responseType: 'blob',
    onDownloadProgress: (percent) => console.log(`${percent}%`)
  });

return <progress value={downloadProgress} max={100} />;
```

> Progress requires the server to send a `Content-Length` header; without it no progress events are reported.

### File Upload

```tsx
const { request, uploadProgress } = useAxly(client);

const handleUpload = async (file: File) => {
  const form = new FormData();
  form.append('file', file);

  // Via client.upload
  const res = await client.upload<{ url: string }>('/upload', form, {
    onUploadProgress: (percent) => setProgress(percent),
    successToast: true,
    customToastMessage: 'File uploaded'
  });
  console.log(res.data.url);

  // Or via useAxly to get `uploadProgress` as state
  await request({ method: 'POST', url: '/upload', data: form });
};
```

### Request Cancellation

**In React** — send with `cancelable: true` and call `cancelRequest`:

```tsx
const { request, cancelRequest, isLoading } = useAxly(client);

const search = async (q: string) => {
  try {
    await request({
      method: 'GET',
      url: '/search',
      params: { q },
      cancelable: true,
      onCancel: () => console.log('Search cancelled')
    });
  } catch (err) {
    if (err instanceof CancelledError) return; // expected
    throw err;
  }
};

<button onClick={cancelRequest} disabled={!isLoading}>
  Cancel
</button>;
```

**Without React** — capture the controller through the `stateUpdater` argument:

```typescript
let controller: AbortController | null = null;

const promise = client.request(
  { method: 'GET', url: '/slow', cancelable: true },
  (update) => {
    if (typeof update !== 'function' && update.abortController) {
      controller = update.abortController;
    }
  }
);

client.cancelRequest(controller); // promise rejects with CancelledError
```

### Toast Notifications

Toasts are shown only in the browser, and only when a `toastHandler` is set (on the config or the request) and `successToast` / `errorToast` is `true`.

```typescript
import { toast } from 'sonner';

const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  toastHandler: (message, type) => {
    if (type === 'error') toast.error(message);
    else if (type === 'warning') toast.warning(message);
    else toast.success(message);
  }
});

await client.request({
  method: 'POST',
  url: '/users',
  data: { name: 'Jane' },
  successToast: true,
  errorToast: true,
  customToastMessage: 'User created!',
  customErrorToastMessage: 'Could not create user'
});
```

Message resolution:

- **Success:** `customToastMessage` → `response.data.message` (if it is a string). If neither exists, no toast is shown.
- **Error:** `customErrorToastMessage` → `error.response.data.message` → `'An error occurred'`.

All messages are passed through `sanitizeToastMessage` (HTML tags stripped, trimmed). Error toasts are not shown for cancelled requests or `AuthError`.

```typescript
type ToastHandler = (
  message: string,
  type?: CustomToastMessageType,
  options?: ToastOptions
) => void;
type CustomToastMessageType =
  'success' | 'error' | 'warning' | 'info' | 'custom' | string;
```

### Error Handling

```typescript
import { AuthError, CancelledError, RequestError } from 'axly';

try {
  await client.request({ method: 'GET', url: '/protected', retry: 2 });
} catch (err) {
  if (err instanceof CancelledError) {
    // aborted by the user
  } else if (err instanceof AuthError) {
    // refresh failed — redirect to login
  } else if (err instanceof RequestError) {
    console.log(err.response?.status, err.response?.data, err.code);
  }
}
```

#### Global `errorHandler`

`errorHandler` runs for every Axios error (after the error toast). Return a response to make the request **succeed** with that value; throw to let Axly reject with `RequestError`.

```typescript
const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  errorHandler: async (err) => {
    if (err.response?.status === 404 && err.config?.method === 'get') {
      return { ...err.response, data: null }; // treat 404 as "no data"
    }
    throw err;
  }
});
```

### Interceptors

Interceptors are registered on each config's own Axios instance.

```typescript
const client = createAxlyClient({
  baseURL: 'https://api.example.com',
  requestInterceptors: [
    (config) => {
      config.headers.set('X-Request-ID', crypto.randomUUID());
      return config;
    }
  ],
  responseInterceptors: [
    (response) => {
      console.log(response.config.url, response.headers['x-response-time']);
      return response;
    }
  ]
});
```

### Node.js Usage

```typescript
// No React needed
import { createAxlyNodeClient, RequestError } from 'axly/client';

const client = createAxlyNodeClient({
  baseURL: 'https://api.example.com',
  token: process.env.API_TOKEN
});

try {
  const { data } = await client.request<User[]>({
    method: 'GET',
    url: '/users',
    retry: 3
  });
} catch (err) {
  // `axly/client` exports the error classes and all helpers too
  if (err instanceof RequestError) console.error(err.status);
}
```

If React is installed in the project, you can also import everything from `axly`.

---

## 🧩 Advanced Features (v3.1)

Everything below is opt-in and backward compatible, with one exception: `authScheme` left `undefined` now sends `Bearer <token>`, as the docs always said.

### Typed Multi-Config Clients

Pass a map of configs. Its keys become the typed `configId`s, so you don't need an `as Record<string, AxlyConfig>` cast. When a request names no `configId`, axly uses `clientOptions.defaultConfigId`, then `'default'`, then the first config.

```typescript
const client = createAxlyClient(
  {
    mainBackend: { baseURL: '/api' },
    fastsend: { baseURL: 'https://fs.example.com' }
  },
  { defaultConfigId: 'mainBackend', cacheMaxEntries: 500 }
);

await client.request({ method: 'GET', url: '/users' }); // → mainBackend
await client.request({ method: 'GET', url: '/x', configId: 'fastsend' });
// client.request({ ..., configId: 'typo' })  ← compile error
```

### Dynamic Auth, Headers & Timeouts

```typescript
createAxlyClient({
  baseURL: '/api',
  withCredentials: true,
  // Read on EVERY request (sync or async), so it can depend on the current route/user.
  tokenCallbacks: { getAccessToken: () => resolveTokenForCurrentRoute() },
  // Static object, or a function read per request (null/undefined values are skipped).
  headers: () => ({ 'X-Store-Scope': scopeTokens().join(',') || null }),
  // A number, or a policy per request. An explicit per-request `timeout` always wins.
  timeout: ({ method, responseType }) =>
    method === 'GET' && responseType !== 'blob' ? 45_000 : undefined,
  retryDelay: (attempt) => 500 * 2 ** attempt, // a `Retry-After` header is always honoured
  axiosConfig: { xsrfCookieName: 'csrf' } // any other axios instance default
});
```

Uploads (120 s) and downloads (15 min) keep their own defaults. A numeric `timeout` is meant for ordinary calls, so it does not apply to them. A timeout function does.

Per request, you can also pass `withCredentials`, `signal`, `retryDelay`, `idempotencyKey`, and `axiosOptions` (raw axios options, merged last).

Every request carries `config.axlyMeta = { configId, startedAt, attempt, idempotencyKey? }`. Interceptors and `errorHandler` can read the timing without stamping it themselves.

### Automatic Idempotency

A slow network turns one save into several in two ways: the user taps again while the first request is still in flight, or retries after a "failure" whose response was simply lost. Turn on `idempotency` and every write is protected:

```typescript
createAxlyClient({
  baseURL: '/api',
  idempotency: true
  // or { header, methods, coalesce, storage, storageKey, maxAge, maxStored, inProgressCodes, generateKey }
});
```

- POST/PUT/PATCH/DELETE get an `Idempotency-Key`, derived from method + URL + params + body (FormData files by name/size/type).
- An identical write that is still in flight is not sent again. The second caller gets the first one's response.
- After success or a definite refusal (4xx), the next identical write gets a fresh key. If the outcome is unknown (no response, 408, 429, 5xx, or a 409 with code `IDEMPOTENT_REQUEST_IN_PROGRESS`), axly keeps the key. It's persisted to `localStorage`, so the user's retry, even after a reload, is replayed by the server instead of writing twice.
- A keyed write retries on exactly those unknown outcomes.
- A caller-owned key is never replaced: `idempotencyKey: key`, or the header in `customHeaders`. Use `idempotencyKey: false` to opt one request out.

Form-owned keys (one key per record across taps):

```tsx
import {
  useIdempotencyKey,
  idempotentRequest,
  fingerprintBody,
  isReplayedResponse
} from 'axly';

const idem = useIdempotencyKey({ persistKey: 'sales-order:new' });
try {
  const res = await request({
    method: 'POST',
    url: '/orders',
    data: body,
    ...idempotentRequest(idem.take(fingerprintBody(body)))
  });
  idem.settle();
  if (isReplayedResponse(res))
    toast('This order was already saved by an earlier attempt.');
} catch (err) {
  idem.settle(err); // keeps the key only when nobody knows whether it landed
}
```

Also exported: `createIdempotencyKey`, `isIndeterminateError`, `isDefiniteRefusal`.

To tell the user why a keyed save was stopped:

```typescript
import {
  isRequestInProgress,
  isIdempotencyKeyReused,
  isReplayedResponse
} from 'axly';

if (isRequestInProgress(err))
  toast.warning('Still saving — check the list before saving again.');
else if (isIdempotencyKeyReused(err))
  toast.warning('Your previous save may have gone through — check the list.');
// on success:
if (isReplayedResponse(res))
  toast.info('Already saved by an earlier attempt — nothing new was created.');
```

Both take an optional list of server codes (defaults `['IDEMPOTENT_REQUEST_IN_PROGRESS']` and `['IDEMPOTENCY_KEY_REUSED']`).

### Handling 401s

```typescript
createAxlyClient({
  baseURL: '/api',
  // Only a 401 on a request that CARRIED an Authorization header (a wrong password on the login form does not).
  // Awaited before the request rejects; concurrent 401s share a single call.
  onUnauthorized: async (err) => {
    if ((await checkSession()) === 'invalid') {
      markPageTerminating();
      logout();
      location.href = '/login';
    }
  },
  shouldHandleUnauthorized: (err) => !err.config?.url?.includes('/auth/')
});
```

A 401 whose `Authorization` no longer matches the current token is ignored: the user signed out, or signed in as someone else, while that request was in flight, so the 401 belongs to a session that is already gone. Set `ignoreStaleUnauthorized: false` to turn this off. A request that set its own `Authorization` header is never treated as stale.

### Client Events

```typescript
client.on('request', (e) => {}); // { configId, method, url, config }
client.on('response', (e) =>
  addBreadcrumb(`${e.method} ${e.url}`, { status: e.status, ms: e.durationMs })
);
client.on('error', (e) => {
  // e.status, e.durationMs, e.error, e.isNetworkError, e.pageTerminating
  if (e.isNetworkError && !e.pageTerminating) probeConnectivity();
  if ((e.status ?? 0) >= 500 || (e.isNetworkError && !e.pageTerminating))
    reportError(e.error);
});
client.on('retry', (e) => {}); // { attempt, delayMs, error }
client.on('refresh', (tokens) => {});
client.on('unauthorized', (err) => {});
client.on('invalidate', () => {}); // e.g. re-render previews when the cache is cleared
```

Event payloads are only built when a listener exists. `pageTerminating` is true for requests killed by the page unloading. Axly tracks `pagehide`/`pageshow` automatically; call `markPageTerminating()` right before a scripted `location.href = …`.

`errorHandler` still runs first. If it returns a response (e.g. an offline fallback), the request succeeds and no `error` event or toast fires.

### Error Messages & Helpers

```typescript
import {
  getErrorMessage,
  getErrorMessageAsync,
  getErrorStatus,
  getServerErrorCode,
  isNetworkError,
  isTimeoutError,
  isCancelledError
} from 'axly';

toast.error(getErrorMessage(err, 'Could not save the order.'));
```

`getErrorMessage` returns the first of these that applies:

1. The server's own message. It understands `{ message }`, `{ error }`, `{ error: { message, issues, fieldErrors } }`, `{ errors: [] }`, `{ detail }`, and plain text; it never returns an HTML error page.
2. A readable line for the status. Override it with `{ statusMessages, networkMessage, serverMessage, extract }`.
3. Your fallback. Axios's "Request failed with status code 403" is never shown.

#### Form field errors

```typescript
import { getFieldErrors } from 'axly';

const fields = getFieldErrors<'name' | `items[${number}].qty`>(err);
// { 'items[0].qty': 'Required', name: 'Too short' }
form.setErrors(fields);
```

It understands Zod `issues` (full paths, so `['items', 0, 'qty']` → `items[0].qty`), `fieldErrors` maps, express-validator / FastAPI `errors: [{ param | loc, msg }]` and Laravel/Rails `errors: { field: [...] }`. These can sit at the top level of the body or under `error`. Change the path format with `{ formatPath }`, or plug in your own envelope with `{ extract }`.

`RequestError` now has `status`, `data` and `isNetworkError`. For `responseType: 'blob'` requests, error bodies are read back into JSON automatically (`parseErrorBlobs`, default `true`), so the message is available synchronously.

### File Downloads

```typescript
const { download } = useAxly(client);

await download({
  url: '/reports/sales.xlsx',
  method: 'POST',
  data: filters,
  expectedType: 'spreadsheetml'
});
// → validates non-empty + MIME type (a JSON error sent with a 200 throws its message),
//   names the file from Content-Disposition (or `fileName`), saves it in the browser.

const { blob } = await client.download({
  url: '/orders/1/pdf',
  save: false
});
showBlobInWindow(previewWindow, blob);
```

`saveBlobAsFile`, `showBlobInWindow` and `parseContentDispositionFileName` are exported too.

To cache generated files (e.g. a document PDF opened for View, then Print, then Share), give `download` a cache and turn on dedupe:

```typescript
const { blob } = await client.download({
  url: `/quotations/${id}/pdf`,
  save: false,
  cache: { ttl: 5 * 60_000, key: quotation.updatedAt }, // an edit busts it
  dedupe: true // View + Download clicked together → one request
});

client.invalidate({ url: /\/pdf/ }); // e.g. after document settings change
client.on('invalidate', () => rerenderPreviews());
```

The cache key includes `responseType` and `baseURL`, so a blob download never collides with a JSON read of the same URL. The cache is LRU-bounded.

### Cancellation with External Signals

```typescript
useQuery({
  queryKey: ['users', params],
  queryFn: ({ signal }) =>
    request({ method: 'GET', url: '/users', params, signal }).then(
      (r) => r.data
    )
});
```

### Per-Request Context

Pass app-level flags to your interceptors, custom adapters and `errorHandler` without marker headers. A header would have to be stripped before it reaches the wire, or it triggers a CORS preflight. `context` lands on `config.axlyMeta.context` and is never sent.

```typescript
await request({
  method: 'POST',
  url: entry.url,
  data: entry.body,
  idempotencyKey: entry.key,
  context: { offlineBypass: true }
});

// interceptor / adapter / errorHandler:
if (config.axlyMeta?.context?.offlineBypass) return config;
```

A FormData body sent with a bare `multipart/form-data` content type (no boundary) has that header dropped, so the runtime sets it with the boundary.

### requestData & Response Unwrapping

Most calls only want the body, and often only the `data` field inside it. Set `unwrap` once per config, then use `requestData`:

```typescript
const client = createAxlyClient({
  baseURL: '/api',
  unwrap: (body) => (body as { data: unknown }).data
});

const user = await client.requestData<User>({ method: 'GET', url: '/me' });
// Same as: (await client.request<{ data: User }>({ ... })).data.data

// Need `meta` too? Skip unwrap for this call:
const page = await requestData<{ data: Row[]; meta: Meta }>({
  method: 'POST',
  url: '/rows/list',
  data: filters,
  unwrap: false
});

useQuery({
  queryKey: ['me'],
  queryFn: ({ signal }) =>
    requestData<User>({ method: 'GET', url: '/me', signal })
});
```

`useAxly` returns `requestData` too. Without `unwrap`, `requestData` resolves with the raw body. To type helpers that take a request function, use `AxlyRequestFn<C>` / `AxlyRequestDataFn<C>` instead of `ReturnType<typeof useAxly>['request']`.

### Timeout Policies

```typescript
import { createTimeoutPolicy } from 'axly';

createAxlyClient({
  baseURL: '/api',
  // JSON reads fail fast on a dead socket; writes and file transfers keep axly's defaults.
  timeout: createTimeoutPolicy({ read: 45_000 /*, write, transfer */ })
});
```

A transfer is a blob, arraybuffer or stream response, or a FormData or Blob body. Any kind you leave out falls back to axly's default: 100s, or 120s for uploads and 15 min for downloads. An explicit per-request `timeout` always wins.

### Chunked Batches (Imports & Sync)

```typescript
import { runInChunks } from 'axly';

const summary = await runInChunks({
  items: rows,
  chunkSize: 500,
  run: (chunk, { signal }) =>
    client.requestData<ChunkResult>({
      method: 'POST',
      url: '/customers/import',
      data: { rows: chunk },
      signal
    }),
  retry: 4, // per chunk, only for no-response / 408 / 429 / 5xx (`shouldRetry` to change)
  maxConsecutiveFailures: 3, // API down → stop instead of grinding through the file
  signal: stopController.signal, // stops BETWEEN chunks; a sent chunk always finishes
  onProgress: ({ processedItems, totalItems }) =>
    setProgress(processedItems / totalItems)
});

// Every chunk is reported: 'fulfilled' (result), 'rejected' (error) or 'skipped' (never sent).
const leftOver = summary.chunks
  .filter((c) => c.status !== 'fulfilled')
  .flatMap((c) => c.items);
```

`summary.stoppedBy` is `'abort'`, `'failures'` or `null`. With automatic idempotency on, a chunk whose response was lost is replayed by the server on retry, not written twice. Set `abortInFlight: true` if the stop signal should also abort the chunk on the wire.

### Server Clock

Turn on `trackServerTime: true` to learn the device-to-server clock offset from `Date` response headers. Your server must expose `Date` via CORS. Then use `client.serverNow()` for the server's time and `client.getServerTimeOffset()` for the offset in ms.

### Render-Efficient useAxly

`useAxly` re-renders a component only for the state fields it actually reads:

```tsx
const { request } = useAxly(client); // never re-renders, no progress listeners attached
const { request, isLoading } = useAxly(client); // re-renders only when isLoading changes
const { request, uploadProgress } = useAxly(client); // progress tracked only here
```

`useAxlyQuery` now refetches when the request's method, URL, params or body change. It also aborts superseded fetches and fetches still running at unmount.

### Full Example: Production App Client

```typescript
import {
  createAxlyClient,
  createTimeoutPolicy,
  markPageTerminating
} from 'axly';

export const axlyClient = createAxlyClient(
  {
    mainBackend: {
      baseURL: config.apiURL,
      withCredentials: true,
      tokenCallbacks: { getAccessToken: () => tokenStorage.get() },
      timeout: createTimeoutPolicy({ read: 45_000 }),
      unwrap: (body) => (body as { data: unknown }).data,
      idempotency: true,
      trackServerTime: true,
      responseInterceptors: [(res) => relabel(res)],
      errorHandler: async (err) =>
        (await offlineFallback(err)) ?? Promise.reject(err),
      onUnauthorized: () => {
        markPageTerminating();
        auth.logout();
        location.href = '/login';
      }
    },
    publicBackend: { baseURL: config.apiURL, idempotency: true }
  },
  { defaultConfigId: 'mainBackend' }
);

axlyClient.on('error', (e) => {
  if (e.pageTerminating) return;
  if (e.isNetworkError) emitNetworkRequestFailed();
  if (e.isNetworkError || (e.status ?? 0) >= 500)
    reportError(e.error, { url: e.url, ms: e.durationMs });
});
```

---

## 📘 TypeScript

Axly is written in strict TypeScript.

```typescript
interface User {
  id: number;
  name: string;
}
interface CreateUserPayload {
  name: string;
}

// Response + body generics
const res = await client.request<User, CreateUserPayload>({
  method: 'POST',
  url: '/users',
  data: { name: 'Jane' }
});
res.data.id; // number

// configId is narrowed to the config map keys
const multi = createAxlyClient({
  default: { baseURL: 'https://api.example.com' },
  billing: { baseURL: 'https://billing.example.com' }
});
multi.request({ method: 'GET', url: '/invoices', configId: 'billing' }); // ✅
multi.request({ method: 'GET', url: '/invoices', configId: 'billng' }); // ❌ type error

// Hooks
const { data } = useAxlyQuery<User[]>({
  client,
  request: { method: 'GET', url: '/users' }
});
// data?.data: User[] | undefined

const mutation = useAxlyMutation<User, CreateUserPayload>({ client });
```

Exported types:

```typescript
import type {
  AxlyClient,
  AxlyConfig,
  RequestOptions,
  UploadOptions,
  InvalidateOptions,
  CacheOptions,
  ContentType,
  ShouldRetry,
  TokenCallbacks,
  RefreshTokens,
  StateData,
  RequestStatus,
  ToastHandler,
  ToastOptions,
  CustomToastMessageType,
  EventHandler,
  AxlyQueryOptions,
  AxlyQueryResult,
  AxlyMutationOptions,
  AxlyMutationResult
} from 'axly';
```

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

**New in v3:** `authScheme`, `shouldRetry`, `cache.staleWhileRevalidate`, `invalidate({ url, predicate })`, the `axly/client` and `axly/react` entry points.

**Behavioral fixes:** cache keys are normalized (param order no longer matters), token refresh happens on the first `401`, and the cache sweep timer no longer keeps Node processes alive.

---

## ✅ Best Practices

- **Create one client per app** and share it via a module export or React context — don't create clients inside components.
- **Name your main config `default`** in multi-config setups so most calls don't need `configId`.
- **Use `useAxlyQuery` for reads, `useAxlyMutation` for writes**, and `useAxly` when you need progress state or cancellation.
- **Invalidate after mutations** (`client.invalidate({ url: '/users' })`) and then `refetch()` affected queries.
- **Turn on `dedupeRequests`** for configs serving shared data (current user, feature flags).
- **Cache rarely-changing data** (`cache: { ttl, staleWhileRevalidate }`); use `refetchInterval` for live data.
- **Only retry idempotent requests** — be careful with `retry` on `POST`.
- **Prefer `tokenCallbacks`** to keep tokens in a single source of truth, and handle `onRefreshFail` to send users to login.
- **In Node.js without React, import from `axly/client`.**

---

## 🛠 Development

The project uses [Bun](https://bun.sh/) and TypeScript (`tsc` emits to `dist/`, no bundler).

```bash
bun install
bun run build           # compile to dist/
bun run watch           # compile in watch mode
bun run lint            # oxlint --fix
bun run prettier:check  # check formatting
```

```text
src/
├── index.ts              # root entry (client + hooks + types + utils)
├── client.ts             # createAxlyClient / createAxlyNodeClient  (axly/client)
├── types/index.ts        # public types
├── utils/                # helpers and error classes
├── internal/             # cache, deduper, emitter, executor (retry/refresh), request keys, token manager
└── react/                # useAxly, useAxlyQuery, useAxlyMutation  (axly/react)
```

A Husky pre-commit hook runs Prettier (via lint-staged), oxlint, and the TypeScript build.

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
