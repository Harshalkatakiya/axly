/** Hands a Blob to the browser as a file save, cleaning the object URL up. */
export const saveBlobAsFile = (blob: Blob, fileName: string): void => {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    // Revoke on the next task: some engines start the download asynchronously.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
};

/**
 * Shows a Blob in a window opened BEFORE the fetch (a window opened after an
 * `await` is a blocked pop-up). The object URL is revoked once the viewer had
 * time to load it.
 */
export const showBlobInWindow = (
  target: Window,
  blob: Blob,
  revokeAfterMs = 60_000
): void => {
  const url = URL.createObjectURL(blob);
  target.location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), revokeAfterMs);
};

const FILENAME_STAR_RE = /filename\*\s*=\s*(?:[\w-]+)?'[^']*'([^;]+)/i;
const FILENAME_RE = /filename\s*=\s*(?:"((?:\\.|[^"\\])*)"|([^;]+))/i;

/** File name from a `Content-Disposition` header value (RFC 6266, incl. `filename*`). */
export const parseContentDispositionFileName = (
  header: unknown
): string | null => {
  if (typeof header !== 'string' || !header) return null;
  const star = FILENAME_STAR_RE.exec(header);
  if (star?.[1]) {
    try {
      return decodeURIComponent(star[1].trim());
    } catch {
      // malformed percent-encoding — fall through to the plain parameter
    }
  }
  const plain = FILENAME_RE.exec(header);
  const value = plain?.[1] ?? plain?.[2];
  return value ? value.replace(/\\(.)/g, '$1').trim() : null;
};
