import type { AxiosResponse } from 'axios';

interface CacheEntry {
  response: AxiosResponse;
  expiresAt: number;
  staleUntil: number;
}

export type CacheLookup<T = unknown> =
  | { status: 'fresh'; response: AxiosResponse<T> }
  | { status: 'stale'; response: AxiosResponse<T> }
  | { status: 'miss' };

const MISS: CacheLookup<never> = { status: 'miss' };

export class CacheStore {
  private entries = new Map<string, CacheEntry>();
  private refreshingKeys = new Set<string>();
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly sweepIntervalMs = 60_000) {}

  get<T = unknown>(key: string): CacheLookup<T> {
    const entry = this.entries.get(key);
    if (!entry) return MISS;
    const now = Date.now();
    if (now < entry.expiresAt) {
      return { status: 'fresh', response: entry.response as AxiosResponse<T> };
    }
    if (now < entry.staleUntil) {
      return { status: 'stale', response: entry.response as AxiosResponse<T> };
    }
    this.delete(key);
    return MISS;
  }

  set(
    key: string,
    response: AxiosResponse,
    ttlMs: number,
    swrMs: number
  ): void {
    const now = Date.now();
    this.entries.set(key, {
      response,
      expiresAt: now + ttlMs,
      staleUntil: now + ttlMs + swrMs
    });
    this.startSweep();
  }

  /** Returns true if this caller should perform the background refresh, false if one is already in-flight. */
  markRefreshing(key: string): boolean {
    if (this.refreshingKeys.has(key)) return false;
    this.refreshingKeys.add(key);
    return true;
  }

  clearRefreshing(key: string): void {
    this.refreshingKeys.delete(key);
  }

  invalidate(predicate?: (key: string) => boolean): void {
    if (!predicate) {
      this.entries.clear();
    } else {
      for (const key of this.entries.keys()) {
        if (predicate(key)) this.entries.delete(key);
      }
    }
    if (this.entries.size === 0) this.stopSweep();
  }

  destroy(): void {
    this.stopSweep();
    this.entries.clear();
    this.refreshingKeys.clear();
  }

  private delete(key: string): void {
    this.entries.delete(key);
    if (this.entries.size === 0) this.stopSweep();
  }

  // The sweep timer only runs while there is something to sweep, so clients
  // that never cache (or whose cache is empty) hold no timers at all.
  private startSweep(): void {
    if (this.timer !== null) return;
    this.timer = setInterval(() => this.sweep(), this.sweepIntervalMs);
    const t = this.timer as unknown as { unref?: () => void };
    if (typeof t.unref === 'function') t.unref();
  }

  private stopSweep(): void {
    if (this.timer === null) return;
    clearInterval(this.timer);
    this.timer = null;
  }

  private sweep(): void {
    const now = Date.now();
    for (const [key, entry] of this.entries) {
      if (entry.staleUntil <= now) this.entries.delete(key);
    }
    if (this.entries.size === 0) this.stopSweep();
  }
}
