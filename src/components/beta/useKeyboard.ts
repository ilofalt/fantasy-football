import { useEffect } from "react";

/** The least the screen shrinks for it to be a keyboard, not the browser's own bars coming and going. */
const KEYBOARD_MIN = 120;
/** After leaving a box, how long before checking the keyboard went, if the phone hasn't said so. */
const LEFT_MS = 250;

/** Inputs that don't bring up a keyboard. */
const NO_KEYS = ["button", "checkbox", "color", "file", "hidden", "image", "radio", "range", "reset", "submit"];
const typesIn = (el: Element | null): boolean =>
  el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !NO_KEYS.includes(el.type));

/**
 * A phone's keyboard covers the page without making it shorter, so anything pinned to the bottom ends up behind
 * it or floating above it. While someone types with the keyboard up, <html> has:
 *
 * - `data-keyboard`: "chat" in the league chat's box (the one marked `data-chat-box`), "box" in any other.
 *   The tab bar and the pop-ups above it hide.
 * - `--keyboard`: how far up from the page's bottom edge the visible part ends. Pin to that instead of 0.
 * - `--visible`: how tall the visible part is, for a sheet to fit in.
 *
 * With no keyboard up, `--nav-shift` is how far the screen's bottom edge is from the page's (up is negative).
 * iPhones sometimes lose track of where the screen is after the keyboard goes or coming back to the app, and the
 * tab bar, pinned to the page's bottom, floated around the screen until the app was reopened. The bar moves by
 * that much to stay on the screen's bottom edge (BottomNav).
 *
 * They're set on the page rather than kept in state because they change as you scroll, and everything would
 * render each time. One call covers the whole app (BetaApp).
 */
export function useKeyboard() {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const root = document.documentElement;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clear = () => {
      root.removeAttribute("data-keyboard");
      root.style.removeProperty("--keyboard");
      root.style.removeProperty("--visible");
      // Zoomed in, the visible part is meant to move around: only at normal size is a gap the phone's mistake.
      const shift = view.scale < 1.01 ? Math.round(view.offsetTop + view.height - window.innerHeight) : 0;
      if (Math.abs(shift) > 1) root.style.setProperty("--nav-shift", `${shift}px`);
      else root.style.removeProperty("--nav-shift");
    };
    const update = () => {
      clearTimeout(timer);
      const el = document.activeElement;
      const page = root.clientHeight;
      // Pinching to zoom shrinks the visible part too; the scale takes that back out.
      if (!typesIn(el) || page - view.height * view.scale <= KEYBOARD_MIN) return clear();
      root.style.removeProperty("--nav-shift");
      root.style.setProperty("--keyboard", `${Math.max(0, Math.round(page - view.offsetTop - view.height))}px`);
      root.style.setProperty("--visible", `${Math.round(view.height)}px`);
      const opening = !root.hasAttribute("data-keyboard");
      root.setAttribute("data-keyboard", el!.hasAttribute("data-chat-box") ? "chat" : "box");
      // A sheet just got shorter: keep the box being typed in on the part that still shows.
      if (opening && el!.closest("[role=dialog]")) el!.scrollIntoView({ block: "nearest" });
    };
    // Not right away: a tap on a sheet's button leaves the box first, and the button mustn't move from under it.
    const left = () => {
      clearTimeout(timer);
      timer = setTimeout(update, LEFT_MS);
    };
    view.addEventListener("resize", update);
    view.addEventListener("scroll", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", left);
    // Coming back to the app, the phone may not say the screen changed: look again.
    const back = () => document.visibilityState === "visible" && update();
    document.addEventListener("visibilitychange", back);
    window.addEventListener("pageshow", update);
    update();
    return () => {
      clearTimeout(timer);
      view.removeEventListener("resize", update);
      view.removeEventListener("scroll", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", left);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("pageshow", update);
      clear();
      root.style.removeProperty("--nav-shift");
    };
  }, []);
}
