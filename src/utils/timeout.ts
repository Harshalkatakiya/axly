import type { TimeoutContext, TimeoutPolicy } from '../types/index.js';

export interface TimeoutPolicyOptions {
  /** GET / HEAD / OPTIONS with a JSON or text body. A read still pending past this is usually a dead socket. */
  read?: number;
  /** POST / PUT / PATCH / DELETE without a file body. */
  write?: number;
  /** Blob / arraybuffer / stream responses and FormData / Blob uploads — the timeout spans the whole transfer. */
  transfer?: number;
}

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const TRANSFER_RESPONSES = new Set(['blob', 'arraybuffer', 'stream']);

const isTransfer = (ctx: TimeoutContext): boolean => {
  if (ctx.responseType && TRANSFER_RESPONSES.has(ctx.responseType)) return true;
  const { data } = ctx;
  return (
    (typeof FormData !== 'undefined' && data instanceof FormData) ||
    (typeof Blob !== 'undefined' && data instanceof Blob)
  );
};

/**
 * A `timeout` policy by request kind. A kind left out falls back to axly's
 * default for it (100s; uploads 120s; downloads 15 min), and an explicit
 * per-request `timeout` always wins.
 *
 *   createAxlyClient({ baseURL, timeout: createTimeoutPolicy({ read: 45_000 }) })
 */
export const createTimeoutPolicy =
  (options: TimeoutPolicyOptions): TimeoutPolicy =>
  (ctx) => {
    if (isTransfer(ctx)) return options.transfer;
    return READ_METHODS.has(ctx.method) ? options.read : options.write;
  };
