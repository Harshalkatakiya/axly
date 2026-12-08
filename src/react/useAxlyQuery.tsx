import type { AxiosResponse } from 'axios';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AxlyClient,
  AxlyQueryOptions,
  AxlyQueryResult,
  RequestOptions,
  RequestStatus
} from '../types/index.js';
import useLatest from './useLatest.js';

const useAxlyQuery = <T = unknown, D = unknown, C extends string = 'default'>(
  options: AxlyQueryOptions<T, D, C>
): AxlyQueryResult<T> => {
  const {
    client,
    request,
    enabled = true,
    refetchOnMount = true,
    refetchInterval = false,
    onSuccess,
    onError
  } = options;

  const [data, setData] = useState<AxiosResponse<T> | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [status, setStatus] = useState<RequestStatus>('idle');
  const [isFetching, setIsFetching] = useState(false);

  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  // Monotonic id of the latest fetch; responses from older fetches are dropped
  // so an overlapping interval/refetch can't overwrite newer data.
  const seqRef = useRef(0);
  const requestRef = useLatest<RequestOptions<D, C>>(request);
  const onSuccessRef = useLatest(onSuccess);
  const onErrorRef = useLatest(onError);

  const runFetch = useCallback(async () => {
    if (!mountedRef.current) return;
    const seq = ++seqRef.current;
    const isCurrent = () => mountedRef.current && seq === seqRef.current;
    // A newer fetch supersedes the one still running — abort it.
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsFetching(true);
    setStatus('loading');
    try {
      const current = requestRef.current;
      // Forward the caller's own signal by hand (`AbortSignal.any` is missing
      // in older WebViews).
      const external = current.signal;
      const forward = (): void => controller.abort();
      if (external?.aborted) controller.abort();
      else external?.addEventListener('abort', forward, { once: true });
      const response = await (client as AxlyClient<C>)
        .request<T, D>({ ...current, signal: controller.signal })
        .finally(() => external?.removeEventListener('abort', forward));
      if (!isCurrent()) return;
      setData(response);
      setError(null);
      setStatus('success');
      onSuccessRef.current?.(response);
    } catch (err) {
      if (!isCurrent() || controller.signal.aborted) return;
      const normalizedError =
        err instanceof Error ? err : new Error(String(err));
      setError(normalizedError);
      setStatus('error');
      onErrorRef.current?.(normalizedError);
    } finally {
      if (isCurrent()) setIsFetching(false);
    }
  }, [client, requestRef, onSuccessRef, onErrorRef]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  // Identity of the request: a change in method/url/params/body refetches.
  const requestKey = useMemo(() => {
    try {
      return JSON.stringify([
        request.configId,
        request.method,
        request.baseURL,
        request.url,
        request.params,
        request.data
      ]);
    } catch {
      return `${String(request.method)}:${request.url}`;
    }
  }, [
    request.configId,
    request.method,
    request.baseURL,
    request.url,
    request.params,
    request.data
  ]);
  const lastKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const isFirst = lastKeyRef.current === null;
    lastKeyRef.current = requestKey;
    if (refetchOnMount || !isFirst) void runFetch();
  }, [enabled, refetchOnMount, runFetch, requestKey]);

  useEffect(() => {
    if (!enabled || !refetchInterval) return;
    const id = setInterval(() => {
      void runFetch();
    }, refetchInterval);
    return () => clearInterval(id);
  }, [enabled, refetchInterval, runFetch]);

  return {
    data,
    error,
    status,
    isLoading: status === 'loading',
    isFetching,
    refetch: runFetch
  };
};

export default useAxlyQuery;
