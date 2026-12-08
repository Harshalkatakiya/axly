import type { AxiosResponse } from 'axios';

export class RequestError extends Error {
  public original?: unknown;
  public response?: AxiosResponse | null;
  public code?: string | number | null;
  constructor(
    message: string,
    original?: unknown,
    response?: AxiosResponse | null,
    code?: string | number | null
  ) {
    super(message);
    this.name = 'RequestError';
    this.original = original;
    this.response = response ?? null;
    this.code = code ?? null;
  }

  /** HTTP status, or `null` when no response arrived. */
  get status(): number | null {
    return this.response?.status ?? null;
  }

  /** Response body, or `undefined` when no response arrived. */
  get data(): unknown {
    return this.response?.data;
  }

  /** An HTTP attempt that got no response at all (offline, DNS, CORS, timeout). */
  get isNetworkError(): boolean {
    if (this.response) return false;
    const original = this.original as
      { isAxiosError?: unknown; code?: unknown } | null | undefined;
    return original?.isAxiosError === true && original.code !== 'ERR_CANCELED';
  }
}

export class AuthError extends Error {
  constructor(message = 'Authentication failed') {
    super(message);
    this.name = 'AuthError';
  }
}

export class CancelledError extends Error {
  constructor() {
    super('Request cancelled');
    this.name = 'CancelledError';
  }
}
