import { flushSync } from "react-dom";

let transitionActive = false;

/**
 * Wraps a UI state switch inside the browser View Transitions API when available
 * and when the user has not requested reduced motion.
 *
 * A rapid second navigation must never be swallowed by a transition still in
 * flight: in that case we commit the update directly instead of asking the
 * browser to start a second transition it will ignore.
 */
export function runWithViewTransition(update: () => void): void {
  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  };

  if (prefersReduced || typeof doc.startViewTransition !== "function" || transitionActive) {
    update();
    return;
  }

  transitionActive = true;
  try {
    const transition = doc.startViewTransition(() => {
      flushSync(() => {
        update();
      });
    });
    transition.finished.finally(() => {
      transitionActive = false;
    });
  } catch {
    transitionActive = false;
    update();
  }
}
