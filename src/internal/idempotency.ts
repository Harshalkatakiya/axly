import type { AxiosResponse } from 'axios';
import type { IdempotencyOptions, IdempotencyStorage } from '../types/index.js';
import {
  createIdempotencyKey,
  DEFAULT_IDEMPOTENCY_HEADER,
  DEFAULT_IN_PROGRESS_CODES,
  hashString,
  isDefiniteRefusal,
  serializeBody
} from '../utils/idempotency.js';

interface StoredKey {
  key: string;
  savedAt: number;
}

const DEFAULT_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];
const DAY_MS = 24 * 60 * 60 * 1000;

const defaultStorage = (): IdempotencyStorage | null => {
  try {
    return typeof window !== 'undefined' && window.localStorage ?
        window.localStorage
      : null;
  } catch {
    // Accessing localStorage throws when storage is blocked.
    return null;
  }
};

export interface PreparedKey {
  key: string;
  /** Identity of "the same request on the wire". */
  flight: string;
  /** Set only for keys axly owns — those are settled automatically. */
  fingerprint: string | null;
}

/**
 * Owns the lifecycle of automatic idempotency keys for one config:
 *
 *   - an identical write (method + URL + params + body) keeps the SAME key until
 *     someone can say how the attempt ended, so a manual retry after a lost
 *     response is replayed server-side instead of writing twice;
 *   - success or a definite refusal mints a fresh key for the next one;
 *   - "nobody knows" keeps it — persisted, so it survives a reload;
 *   - an identical write still in flight is answered from the first one.
 *
 * A caller-owned key is never replaced and its lifecycle stays the caller's.
 */
export class IdempotencyManager {
  readonly header: string;
  readonly coalesce: boolean;
  readonly inProgressCodes: readonly string[];
  private readonly methods: Set<string>;
  private readonly storage: IdempotencyStorage | null;
  private readonly storageKey: string;
  private readonly maxAge: number;
  private readonly maxStored: number;
  private readonly generateKey: () => string;
  private readonly live = new Map<string, string>();
  private readonly inflight = new Map<string, Promise<AxiosResponse>>();
  // Persisted keys, loaded lazily once and written through on change.
  private stored: Map<string, StoredKey> | null = null;

  constructor(configId: string, options: IdempotencyOptions) {
    this.header = options.header ?? DEFAULT_IDEMPOTENCY_HEADER;
    this.coalesce = options.coalesce ?? true;
    this.inProgressCodes = options.inProgressCodes ?? DEFAULT_IN_PROGRESS_CODES;
    this.methods = new Set(
      (options.methods ?? DEFAULT_METHODS).map((m) => m.toUpperCase())
    );
    this.storage =
      options.storage === undefined ? defaultStorage() : options.storage;
    this.storageKey = options.storageKey ?? `axly.idempotency.${configId}`;
    this.maxAge = options.maxAge ?? DAY_MS;
    this.maxStored = options.maxStored ?? 50;
    this.generateKey = options.generateKey ?? createIdempotencyKey;
  }

  appliesTo(method: string): boolean {
    return this.methods.has(method);
  }

  prepare(
    method: string,
    target: string,
    params: unknown,
    data: unknown,
    explicitKey: string | null
  ): PreparedKey {
    let paramsText = '';
    if (params != null) {
      try {
        paramsText = JSON.stringify(params);
      } catch {
        // unserialisable params — the body still separates requests
      }
    }
    // The method is part of the fingerprint: PATCH and DELETE of the same URL
    // with empty bodies must never share a key.
    const fingerprint = hashString(
      `${method}|${target}|${paramsText}|${serializeBody(data)}`
    );
    if (explicitKey !== null) {
      return {
        key: explicitKey,
        flight: `${fingerprint}|${explicitKey}`,
        fingerprint: null
      };
    }
    let key = this.live.get(fingerprint);
    if (!key) {
      key = this.readStored().get(fingerprint)?.key ?? this.generateKey();
      this.live.set(fingerprint, key);
    }
    return { key, flight: fingerprint, fingerprint };
  }

  /** Decide whether the next identical write reuses this key. */
  settle(fingerprint: string | null, error?: unknown): void {
    if (fingerprint === null) return;
    if (error === undefined || isDefiniteRefusal(error, this.inProgressCodes)) {
      this.live.delete(fingerprint);
      const stored = this.readStored();
      if (stored.delete(fingerprint)) this.writeStored();
      return;
    }
    const key = this.live.get(fingerprint);
    if (!key || !this.storage) return;
    const stored = this.readStored();
    stored.delete(fingerprint);
    stored.set(fingerprint, { key, savedAt: Date.now() });
    this.writeStored();
  }

  /** Run `send` unless an identical write is already in flight; share its result then. */
  run<T>(
    flight: string,
    send: () => Promise<AxiosResponse<T>>,
    isCancel: (err: unknown) => boolean
  ): Promise<AxiosResponse<T>> {
    if (!this.coalesce) return send();
    const pending = this.inflight.get(flight) as
      Promise<AxiosResponse<T>> | undefined;
    if (pending) {
      return pending.then(
        (response) => ({ ...response }),
        // The first caller cancelling says nothing about this one.
        (err: unknown) => {
          if (isCancel(err)) return send();
          throw err;
        }
      );
    }
    const request = send();
    this.inflight.set(flight, request as Promise<AxiosResponse>);
    const clear = (): void => {
      if (this.inflight.get(flight) === request) this.inflight.delete(flight);
    };
    request.then(clear, clear);
    return request;
  }

  clear(): void {
    this.inflight.clear();
    this.live.clear();
  }

  private readStored(): Map<string, StoredKey> {
    if (this.stored) return this.stored;
    const map = new Map<string, StoredKey>();
    this.stored = map;
    if (!this.storage) return map;
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (!raw) return map;
      const parsed = JSON.parse(raw) as Record<string, StoredKey>;
      const now = Date.now();
      const entries = Object.entries(parsed)
        .filter(
          ([, v]) =>
            !!v &&
            typeof v.key === 'string' &&
            typeof v.savedAt === 'number' &&
            now - v.savedAt <= this.maxAge
        )
        .sort(([, a], [, b]) => a.savedAt - b.savedAt);
      for (const [fp, v] of entries) map.set(fp, v);
    } catch {
      // corrupt payload or blocked storage — memory only
    }
    return map;
  }

  private writeStored(): void {
    if (!this.storage || !this.stored) return;
    const now = Date.now();
    for (const [fp, v] of this.stored) {
      if (now - v.savedAt > this.maxAge) this.stored.delete(fp);
    }
    // Insertion order is oldest-first; drop the oldest beyond the cap.
    while (this.stored.size > this.maxStored) {
      const oldest = this.stored.keys().next().value;
      if (oldest === undefined) break;
      this.stored.delete(oldest);
    }
    try {
      if (this.stored.size === 0) this.storage.removeItem(this.storageKey);
      else
        this.storage.setItem(
          this.storageKey,
          JSON.stringify(Object.fromEntries(this.stored))
        );
    } catch {
      // storage unavailable — the in-memory key still covers this session
    }
  }
}
