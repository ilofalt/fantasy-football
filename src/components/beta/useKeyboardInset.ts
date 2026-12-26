import { useEffect, type RefObject } from "react";

/** The least the screen shrinks for it to be a keyboard, not the browser's own bars coming and going. */
const KEYBOARD_MIN = 120;

/**
 * A phone's keyboard covers the page without making it shorter, so anything pinned to the bottom ends up behind
 * it or floating above it. While `input` is focused with the keyboard up, <html> has `data-keyboard`, and
 * `--keyboard` is how far up from the page's bottom edge the visible part ends: pin to that instead. It's set on
 * the page rather than kept in state because it changes as you scroll, and the whole chat would render each time.
 */
export function useKeyboardInset(input: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const root = document.documentElement;
    const clear = () => {
      root.removeAttribute("data-keyboard");
      root.style.removeProperty("--keyboard");
    };
    const update = () => {
      const page = root.clientHeight;
      // Pinching to zoom shrinks the visible part too; the scale takes that back out.
      const up = document.activeElement === input.current && page - view.height * view.scale > KEYBOARD_MIN;
      if (!up) return clear();
      root.style.setProperty("--keyboard", `${Math.max(0, Math.round(page - view.offsetTop - view.height))}px`);
      root.setAttribute("data-keyboard", "");
    };
    view.addEventListener("resize", update);
    view.addEventListener("scroll", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", clear);
    return () => {
      view.removeEventListener("resize", update);
      view.removeEventListener("scroll", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", clear);
      clear();
    };
  }, [input]);
}
