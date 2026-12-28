/**
 * The Telegram bridge. Every helper degrades to a no-op or a browser fallback
 * when the app is opened outside Telegram.
 */

/** Look up a method on the bridge by dotted path; an empty path is the WebApp object itself. */
const get = (path) => {
  const bridge = isBale() ? window.Bale?.WebApp : window.Telegram?.WebApp;
  if (!path) return bridge;
  return path.split(".").reduce((value, key) => value?.[key], bridge);
};

const getTg = () => window.Telegram?.WebApp ?? null;
const isBale = () => true;

/**
 * Whether we really run inside Telegram. The official bridge script also
 * creates window.Telegram, and even TelegramGameProxy, in a plain browser, so
 * rely on what only a Telegram client provides: the signed initData or the
 * tgWebApp* parameters it appends to the launch URL.
 */
export function inTelegram() {
  if (!getTg()) return false;
  const params = new URLSearchParams(location.search);
  return Boolean(getTg().initData || params.has("tgWebAppPlatform") || params.has("tgWebAppData"));
}

export const isPreview = () => Boolean(window.__APARAT_PREVIEW__);
export const appPlatform = () => isBale() ? "bale" : inTelegram() ? "telegram" : "web";
export const startParam = () => isBale()
  ? get()?.startParam || new URLSearchParams(location.search).get("tgWebAppStartParam")
  : get()?.initDataUnsafe?.start_param ?? null;

/**
 * The user Telegram says is opening the app, for showing their picture and
 * name. Nothing here is verified, so it is never used to decide anything.
 */
export function telegramUser() {
  const user = get()?.initDataUnsafe?.user;
  if (!user || typeof user !== "object") return null;
  return {
    id: Number(user.id) || 0,
    firstName: String(user.first_name ?? ""),
    lastName: String(user.last_name ?? ""),
    username: user.username ? String(user.username) : "",
    photoUrl: typeof user.photo_url === "string" ? user.photo_url : "",
  };
}

/** Call a bridge method if this Telegram client has it. Returns whether it existed. */
function call(path, ...args) {
  const method = get(path);
  if (typeof method !== "function") return false;
  const parent = path.includes(".") ? path.slice(0, path.lastIndexOf(".")) : "";
  try {
    method.apply(get(parent), args);
  } catch (error) {
    console.warn(`Telegram.WebApp.${path} failed:`, error);
  }
  return true;
}

const NIGHT = "#0a1411";

export function initTelegram() {
  call("ready");
  call("expand");
  call("disableVerticalSwipes");
  if (!isBale()) {
    call("setHeaderColor", { color: NIGHT });
    call("setBackgroundColor", NIGHT);
  }
}

export const haptic = {
  tap: () => call("HapticFeedback.impactOccurred", "light"),
};

/** Open a web page in Telegram's in-app browser (or a new tab outside Telegram). */
export function openLink(url) {
  haptic.tap();
  if (appPlatform() === "web" && !isPreview()) return window.open(url, "_blank", "noopener");
  const options = isBale() ? { try_instant_view: true } : undefined;
  if (!call("openLink", url, options)) window.open(url, "_blank", "noopener");
}
