import type { AxiosResponse } from 'axios';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AxlyClient, RequestOptions, StateData } from '../types/index.js';

const initialState: StateData = {
  isLoading: false,
  status: 'idle',
  uploadProgress: 0,
  downloadProgress: 0,
  abortController: null
};

const useAxly = <C extends string = 'default'>(client: AxlyClient<C>) => {
  const mountedRef = useRef<boolean>(true);
  const abortRef = useRef<AbortController | null>(null);
  const [state, setState] = useState<StateData>(initialState);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const request = useCallback(
    <T = unknown, D = unknown>(
      options: RequestOptions<D, C>
    ): Promise<AxiosResponse<T>> => {
      const updater = (
        update: Partial<StateData> | ((prev: StateData) => StateData)
      ): void => {
        if (!mountedRef.current) return;
        if (typeof update === 'function') {
          setState(update);
          return;
        }
        if ('abortController' in update) {
          abortRef.current = update.abortController ?? null;
        }
        setState((prev) => ({ ...prev, ...update }));
      };
      return client.request<T, D>(options, updater);
    },
    [client]
  );

  const cancelRequest = useCallback((): void => {
    const controller = abortRef.current;
    if (!controller) return;
    controller.abort();
    abortRef.current = null;
    if (mountedRef.current) {
      setState((prev) => ({ ...prev, abortController: null }));
    }
  }, []);

  return { request, cancelRequest, ...state };
};

export default useAxly;
