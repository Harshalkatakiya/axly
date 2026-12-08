import { useEffect, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';

// useLayoutEffect warns during SSR on older React versions; fall back to useEffect there.
const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

// Keeps a ref pointing at the latest value without writing to it during render,
// so callbacks can read fresh props without being re-created.
const useLatest = <V>(value: V): RefObject<V> => {
  const ref = useRef(value);
  useIsomorphicLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
};

export default useLatest;
