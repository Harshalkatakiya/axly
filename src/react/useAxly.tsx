import type { AxiosResponse } from 'axios';
import { useCallback, useEffect, useReducer, useState } from 'react';
import type {
  AxlyClient,
  DataRequestOptions,
  DownloadOptions,
  DownloadResult,
  RequestOptions,
  StateData,
  StateUpdater
} from '../types/index.js';

const initialState: StateData = {
  isLoading: false,
  status: 'idle',
  uploadProgress: 0,
  downloadProgress: 0,
  abortController: null
};

const STATE_KEYS = Object.keys(initialState) as Array<keyof StateData>;

export type UseAxlyResult<C extends string = 'default'> = StateData & {
  request: <T = unknown, D = unknown>(
    options: RequestOptions<D, C>
  ) => Promise<AxiosResponse<T>>;
  /** `request`, resolving with the (unwrapped) body. */
  requestData: <T = unknown, D = unknown>(
    options: DataRequestOptions<D, C>
  ) => Promise<T>;
  download: <D = unknown>(
    options: DownloadOptions<D, C>
  ) => Promise<DownloadResult>;
  cancelRequest: () => void;
};

interface StateStore {
  state: StateData;
  // The fields this component has read — only changes to these re-render it.
  used: Set<keyof StateData>;
  mounted: boolean;
  abort: AbortController | null;
  updater: StateUpdater;
  /** Marks the store mounted; the returned cleanup marks it unmounted. */
  mount: () => () => void;
}

const createStore = (forceRender: () => void): StateStore => {
  const store: StateStore = {
    state: initialState,
    used: new Set(),
    mounted: true,
    abort: null,
    updater: undefined as unknown as StateUpdater,
    mount: () => {
      store.mounted = true;
      return () => {
        store.mounted = false;
      };
    }
  };
  const update = (
    next: Partial<StateData> | ((prev: StateData) => StateData)
  ): void => {
    if (!store.mounted) return;
    const prev = store.state;
    const merged =
      typeof next === 'function' ? next(prev) : { ...prev, ...next };
    if (typeof next !== 'function' && 'abortController' in next) {
      store.abort = next.abortController ?? null;
    }
    store.state = merged;
    for (const key of store.used) {
      if (prev[key] !== merged[key]) {
        forceRender();
        return;
      }
    }
  };
  // Progress listeners are attached only while someone reads the progress.
  store.updater = Object.defineProperties(update, {
    trackUploadProgress: { get: () => store.used.has('uploadProgress') },
    trackDownloadProgress: { get: () => store.used.has('downloadProgress') }
  }) as StateUpdater;
  return store;
};

/**
 * Binds a client to a component and exposes the request state.
 *
 * State is tracked by access: a component re-renders only for the fields it
 * actually reads (`isLoading`, `uploadProgress`, …). The common
 * `const { request } = useAxly(client)` therefore never re-renders its host
 * and never pays for progress tracking.
 */
const useAxly = <C extends string = 'default'>(
  client: AxlyClient<C>
): UseAxlyResult<C> => {
  const [, forceRender] = useReducer((n: number) => n + 1, 0);
  const [store] = useState(() => createStore(forceRender));

  useEffect(() => store.mount(), [store]);

  const request = useCallback(
    <T = unknown, D = unknown>(
      options: RequestOptions<D, C>
    ): Promise<AxiosResponse<T>> =>
      client.request<T, D>(options, store.updater),
    [client, store]
  );

  const requestData = useCallback(
    <T = unknown, D = unknown>(options: DataRequestOptions<D, C>): Promise<T> =>
      client.requestData<T, D>(options, store.updater),
    [client, store]
  );

  const download = useCallback(
    <D = unknown,>(options: DownloadOptions<D, C>): Promise<DownloadResult> =>
      client.download<D>(options, store.updater),
    [client, store]
  );

  const cancelRequest = useCallback((): void => {
    const controller = store.abort;
    if (!controller) return;
    controller.abort();
    store.updater({ abortController: null });
  }, [store]);

  const result = {
    request,
    requestData,
    download,
    cancelRequest
  } as UseAxlyResult<C>;
  for (const key of STATE_KEYS) {
    Object.defineProperty(result, key, {
      enumerable: true,
      get: () => {
        store.used.add(key);
        return store.state[key];
      }
    });
  }
  return result;
};

export default useAxly;
