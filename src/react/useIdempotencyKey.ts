import { useCallback, useRef } from 'react';
import type { IdempotencyStorage } from '../types/index.js';
import {
  createIdempotencyKey,
  isDefiniteRefusal
} from '../utils/idempotency.js';

const DAY_MS = 24 * 60 * 60 * 1000;

interface HeldKey {
  key: string;
  // The content the key was taken for, when the form passed one to `take`.
  fingerprint?: string;
}

interface StoredKey extends HeldKey {
  savedAt: number;
}

export interface IdempotencyKeyHandle {
  /** The key for the attempt about to be made — stable until it settles, and (with a fingerprint) only for the SAME content. */
  take: (fingerprint?: string) => string;
  /** Report how the attempt ended; decides whether the next one reuses the key. */
  settle: (error?: unknown) => void;
  /** Drop the key unconditionally (form reset or abandoned). */
  reset: () => void;
}

export interface UseIdempotencyKeyOptions {
  /** Stable identity (e.g. `'sales-order:new'`) under which the key survives a reload. Omit for memory only. */
  persistKey?: string | null;
  /** Storage for persisted keys. Default `localStorage`. */
  storage?: IdempotencyStorage | null;
  /** Prefix of the storage entry. Default `'axly.idem.'`. */
  storagePrefix?: string;
  /** How long a persisted key stays reusable. Default 24h. */
  maxAge?: number;
  /** Server codes meaning "first attempt still running". */
  inProgressCodes?: readonly string[];
}

const getDefaultStorage = (): IdempotencyStorage | null => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

/**
 * Owns ONE form's idempotency key. Reuse it while nobody can say whether the
 * write landed; mint a new one once someone can:
 *
 *   - success → new key (the next save is a different record);
 *   - the server refused (validation, permission, rule) → new key;
 *   - no answer (network, timeout, 408, 5xx) → KEEP it, so the user's manual
 *     retry is replayed by the server instead of writing a second record.
 *
 * Pass `take(fingerprintBody(body))` when the request carries files, so a
 * kept key is only reused for the same content.
 */
export const useIdempotencyKey = ({
  persistKey = null,
  storage,
  storagePrefix = 'axly.idem.',
  maxAge = DAY_MS,
  inProgressCodes
}: UseIdempotencyKeyOptions = {}): IdempotencyKeyHandle => {
  const keyRef = useRef<HeldKey | null>(null);

  const io = useCallback(() => {
    if (!persistKey) return null;
    const store = storage === undefined ? getDefaultStorage() : storage;
    return store ? { store, name: `${storagePrefix}${persistKey}` } : null;
  }, [persistKey, storage, storagePrefix]);

  const read = useCallback((): HeldKey | null => {
    const target = io();
    if (!target) return null;
    try {
      const raw = target.store.getItem(target.name);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as StoredKey;
      if (
        !parsed?.key ||
        typeof parsed.savedAt !== 'number' ||
        Date.now() - parsed.savedAt > maxAge
      ) {
        target.store.removeItem(target.name);
        return null;
      }
      return { key: parsed.key, fingerprint: parsed.fingerprint };
    } catch {
      return null;
    }
  }, [io, maxAge]);

  const clear = useCallback(() => {
    const target = io();
    if (!target) return;
    try {
      target.store.removeItem(target.name);
    } catch {
      /* nothing to clear */
    }
  }, [io]);

  const take = useCallback(
    (fingerprint?: string) => {
      const fits = (held: HeldKey | null): held is HeldKey =>
        !!held &&
        (fingerprint === undefined || held.fingerprint === fingerprint);
      if (!fits(keyRef.current)) {
        const stored = read();
        keyRef.current =
          fits(stored) ? stored : { key: createIdempotencyKey(), fingerprint };
      }
      const target = io();
      if (target) {
        try {
          target.store.setItem(
            target.name,
            JSON.stringify({
              savedAt: Date.now(),
              ...keyRef.current
            } satisfies StoredKey)
          );
        } catch {
          /* storage unavailable — in-memory key only */
        }
      }
      return keyRef.current.key;
    },
    [io, read]
  );

  const reset = useCallback(() => {
    keyRef.current = null;
    clear();
  }, [clear]);

  const settle = useCallback(
    (error?: unknown) => {
      if (error === undefined || isDefiniteRefusal(error, inProgressCodes)) {
        keyRef.current = null;
        clear();
      }
    },
    [clear, inProgressCodes]
  );

  return { take, settle, reset };
};

export default useIdempotencyKey;
