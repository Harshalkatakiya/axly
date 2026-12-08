import { getErrorStatus, isCancelledError } from './http.js';
import { delay } from './delay.js';

export type ChunkStatus = 'fulfilled' | 'rejected' | 'skipped';

export interface ChunkOutcome<T, R> {
  /** Zero-based chunk number. */
  index: number;
  /** Zero-based position of the chunk's first item in `items`. */
  start: number;
  items: T[];
  status: ChunkStatus;
  result?: R;
  /** The last error of a rejected chunk. */
  error?: unknown;
  /** Attempts made (0 for a skipped chunk). */
  attempts: number;
}

export interface ChunkProgress {
  totalItems: number;
  /** Items in chunks that have finished (fulfilled, rejected or skipped). */
  processedItems: number;
  totalChunks: number;
  completedChunks: number;
  failedChunks: number;
}

export interface ChunkRunInfo {
  index: number;
  start: number;
  /** Zero-based attempt for this chunk. */
  attempt: number;
  signal?: AbortSignal;
}

export interface RunInChunksOptions<T, R> {
  items: readonly T[];
  chunkSize: number;
  /** Sends one chunk. Pass `info.signal` to the request so a stop also aborts the chunk on the wire. */
  run: (chunk: T[], info: ChunkRunInfo) => Promise<R>;
  /** Retries per chunk. Default 3. */
  retry?: number;
  /** Delay before retry `attempt` (zero-based). Default 1s, 2s, 4s… capped at 15s. */
  retryDelay?: number | ((attempt: number, error: unknown) => number);
  /** Default: no response, 408, 429 or 5xx — failures that say nothing about the rows. */
  shouldRetry?: (error: unknown, attempt: number) => boolean;
  /** Stop sending after this many chunks fail in a row (the API is down). Default: never. */
  maxConsecutiveFailures?: number;
  /** Stops the run BETWEEN chunks (and during a retry wait); remaining chunks are reported as skipped. */
  signal?: AbortSignal;
  /** Abort the chunk in flight too when `signal` fires. Default `false` — a sent chunk is finished, so nothing is left half-written or unreported. */
  abortInFlight?: boolean;
  onProgress?: (progress: ChunkProgress) => void;
  onChunk?: (outcome: ChunkOutcome<T, R>) => void;
}

export interface ChunkRunSummary<T, R> {
  chunks: ChunkOutcome<T, R>[];
  fulfilled: number;
  rejected: number;
  skipped: number;
  /** Why the run ended early, if it did. */
  stoppedBy: 'abort' | 'failures' | null;
}

/** Default retry predicate of `runInChunks`. */
export const isTransientError = (error: unknown): boolean => {
  if (isCancelledError(error)) return false;
  const status = getErrorStatus(error);
  if (status === undefined) return true;
  return status === 408 || status === 429 || status >= 500;
};

const defaultChunkDelay = (attempt: number): number =>
  Math.min(1000 * 2 ** attempt, 15_000);

/**
 * Sends a large list in sequential chunks — bulk imports, sync uploads — with
 * per-chunk retry, progress, a stop signal and a circuit breaker. Every chunk
 * is reported (fulfilled, rejected or skipped), so the caller can always tell
 * exactly which items are left to send.
 *
 * Retrying a write is only safe when it is idempotent: pair it with an
 * idempotency key (automatic idempotency does this per identical body).
 */
export const runInChunks = async <T, R>(
  options: RunInChunksOptions<T, R>
): Promise<ChunkRunSummary<T, R>> => {
  const {
    items,
    run,
    retry = 3,
    retryDelay,
    shouldRetry = isTransientError,
    maxConsecutiveFailures = Infinity,
    signal,
    abortInFlight = false,
    onProgress,
    onChunk
  } = options;
  const chunkSize = Math.max(1, Math.floor(options.chunkSize));
  const totalItems = items.length;
  const totalChunks = Math.ceil(totalItems / chunkSize);
  const chunks: ChunkOutcome<T, R>[] = [];
  let processedItems = 0;
  let failedChunks = 0;
  let consecutiveFailures = 0;
  let stoppedBy: ChunkRunSummary<T, R>['stoppedBy'] = null;

  const record = (outcome: ChunkOutcome<T, R>): void => {
    chunks.push(outcome);
    processedItems += outcome.items.length;
    if (outcome.status === 'rejected') failedChunks++;
    onChunk?.(outcome);
  };
  const report = (): void =>
    onProgress?.({
      totalItems,
      processedItems,
      totalChunks,
      completedChunks: chunks.length,
      failedChunks
    });

  for (let index = 0; index < totalChunks; index++) {
    const start = index * chunkSize;
    const chunk = items.slice(start, start + chunkSize);
    if (stoppedBy || signal?.aborted) {
      stoppedBy ??= 'abort';
      record({ index, start, items: chunk, status: 'skipped', attempts: 0 });
      continue;
    }

    let attempts = 0;
    let outcome: ChunkOutcome<T, R> | null = null;
    for (let attempt = 0; attempt <= retry; attempt++) {
      attempts = attempt + 1;
      try {
        const result = await run(chunk, {
          index,
          start,
          attempt,
          ...(abortInFlight && signal && { signal })
        });
        outcome = {
          index,
          start,
          items: chunk,
          status: 'fulfilled',
          result,
          attempts
        };
        break;
      } catch (error) {
        outcome = {
          index,
          start,
          items: chunk,
          status: 'rejected',
          error,
          attempts
        };
        if (
          attempt >= retry ||
          signal?.aborted ||
          !shouldRetry(error, attempt)
        ) {
          break;
        }
        const wait =
          typeof retryDelay === 'function' ? retryDelay(attempt, error)
          : typeof retryDelay === 'number' ? retryDelay
          : defaultChunkDelay(attempt);
        try {
          await delay(Math.max(0, wait), signal);
        } catch {
          break; // stopped while waiting — keep the chunk as rejected
        }
      }
    }
    if (!outcome) continue;
    record(outcome);

    if (outcome.status === 'rejected') {
      consecutiveFailures++;
      if (consecutiveFailures >= maxConsecutiveFailures) stoppedBy = 'failures';
    } else {
      consecutiveFailures = 0;
    }
    report();
  }
  if (stoppedBy) report();

  let fulfilled = 0;
  let rejected = 0;
  let skipped = 0;
  for (const c of chunks) {
    if (c.status === 'fulfilled') fulfilled++;
    else if (c.status === 'rejected') rejected++;
    else skipped++;
  }
  return { chunks, fulfilled, rejected, skipped, stoppedBy };
};
