import { haptic } from "./tg.js?v=my79tvuq";

let renderer = null;

/** The shell installs the function that puts a route on screen. */
export function setRenderer(fn) {
  renderer = fn;
}

/**
 * Top-level tabs replace the history entry. A visit to the live player keeps
 * the previous screen so the back button can return to the same section.
 */
export function go(route, params = {}) {
  if (!renderer) return;
  haptic.tap();
  if (["watch","match","reels"].includes(route)) history.pushState({ route, params }, "");
  else history.replaceState({ route, params }, "");
  renderer(route, params);
}
