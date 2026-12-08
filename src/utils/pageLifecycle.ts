// A page that is being torn down aborts every in-flight request, and axios
// reports each one as a bare network error — indistinguishable from a dead
// socket. Tracking "the document is going away" lets axly flag those failures
// (`pageTerminating` on the `error` event) so they are not reported as outages.

let terminating = false;
let installed = false;

export const isPageTerminating = (): boolean => terminating;

/**
 * Declare that the document is about to be replaced. Call it right BEFORE a
 * deliberate `location.href = …` / `location.reload()` — `pagehide` only fires
 * once unloading has begun, and a scripted navigation can kill sockets first.
 */
export const markPageTerminating = (): void => {
  terminating = true;
};

/**
 * Arms automatic teardown detection. Idempotent and a no-op outside browsers;
 * every browser client calls it on creation.
 *
 * `pagehide` rather than `beforeunload`: the latter can still be cancelled by a
 * "leave this page?" prompt, which would latch the flag on for the rest of the
 * session.
 */
export const installPageLifecycle = (): void => {
  if (installed || typeof window === 'undefined') return;
  if (typeof window.addEventListener !== 'function') return;
  installed = true;
  window.addEventListener('pagehide', markPageTerminating);
  // Back from the bfcache, or foregrounded after a mobile `pagehide`: requests
  // are real again.
  const revive = (): void => {
    terminating = false;
  };
  window.addEventListener('pageshow', revive);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') revive();
    });
  }
};
