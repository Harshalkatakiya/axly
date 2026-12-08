import type { AxiosResponse } from 'axios';
import { useCallback, useEffect, useRef, useState } from 'react';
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
    setIsFetching(true);
    setStatus('loading');
    try {
      const response = await (client as AxlyClient<C>).request<T, D>(
        requestRef.current
      );
      if (!isCurrent()) return;
      setData(response);
      setError(null);
      setStatus('success');
      onSuccessRef.current?.(response);
    } catch (err) {
      if (!isCurrent()) return;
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
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    if (refetchOnMount) void runFetch();
  }, [enabled, refetchOnMount, runFetch]);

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
