export const delay = (ms: number, signal?: AbortSignal | null): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const onAbort = (): void => {
      clearTimeout(id);
      reject(signal?.reason);
    };
    const id = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });

export const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null;

export const hasMessageInResponse = (
  data: unknown
): data is { message: string } =>
  isObject(data) && typeof data['message'] === 'string';

export const isBrowser =
  typeof window !== 'undefined' && typeof window.document !== 'undefined';

const HTML_TAG_RE = /<[^>]*>/g;

export const sanitizeToastMessage = (message: string): string =>
  message.indexOf('<') === -1 ?
    message.trim()
  : message.replace(HTML_TAG_RE, '').trim();

export const exponentialBackoffWithJitter = (
  attempt: number,
  base = 500,
  cap = 30000
) => Math.min(cap, base * 2 ** attempt) + Math.floor(Math.random() * base);
