/** Coming back to the app: a moment for the eye waits this long for the screen to be up again. */
const BACK_MS = 600;

/**
 * Runs `fn` after `ms`, once the page is in view: a moment that comes while the app's in the background (a phone's
 * other app, another tab) waits for it to come back, instead of playing where nobody sees it.
 */
export function whenVisible(fn: () => void, ms = 0) {
  if (typeof document === "undefined" || !document.hidden) {
    window.setTimeout(fn, ms);
    return;
  }
  const back = () => {
    if (document.hidden) return;
    document.removeEventListener("visibilitychange", back);
    window.setTimeout(fn, Math.max(ms, BACK_MS));
  };
  document.addEventListener("visibilitychange", back);
}
