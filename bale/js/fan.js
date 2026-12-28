import { api } from "./api.js";
import { appPlatform, telegramUser } from "./tg.js";
import { h, openSheet } from "./ui.js";
import { fa, matchStatus, clockLabel } from "./format.js";
import { go } from "./router.js";

const platform = appPlatform();
const bridge = platform === "bale" ? window.Bale?.WebApp : window.Telegram?.WebApp;
const storageKey = "sport-v2:" + platform + ":" + (telegramUser()?.id || "guest");
export const fan = {
  teams: [],
  sports: [],
  reporters: [],
  alerts: {},
  followed: [],
  daily: "",
  spoiler: false,
  saved: [],
  videos: [],
  likes: [],
  history: [],
  recent: [],
  version: 0,
  active: false,
  connected: false,
};
let sync = Promise.resolve();
export const actionButton = (text, onclick, cls = "") =>
  h("button", { type: "button", class: "fan-action " + cls, onclick }, text);
export const keyFor = (game) => game.uuid || game.id;
export const follows = (game) =>
  fan.teams.some((team) => team === game.team1 || team === game.team2) ||
  fan.sports.includes(game.sport) ||
  fan.reporters.includes(game.reporter);
export const canVote = (m) =>
  m.team1 && m.team2 && m.team1 !== m.team2 && ![m.team1, m.team2].includes("غیره") && matchStatus(m) === "soon";
export const cleanTitle = (text) =>
  !fan.spoiler
    ? text
    : /پیروزی|شکست|تساوی|برتری|باخت|صعود|حذف|قهرمان شد/.test(text)
      ? "ویدیو · عنوان پنهان شد"
      : String(text)
          .replace(/[۰-۹0-9]+\s*[-–:−]\s*[۰-۹0-9]+/g, " – ")
          .split("|")[0];
export function toast(text) {
  document.querySelector(".toast")?.remove();
  const el = h("div", { class: "toast", role: "status" }, text);
  document.body.append(el);
  setTimeout(() => el.remove(), 3200);
}
export function localSave() {
  const { version, active, connected, ...data } = fan;
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
  } catch {
    toast("ذخیره در این مرورگر در دسترس نیست");
  }
}
export function fanApi(action, item, value) {
  if (!bridge?.initData) return Promise.reject(new Error("login"));
  return api("/api/fan", {
    method: "POST",
    body: { platform, initData: bridge.initData, action, item, value, version: fan.version },
    timeoutMs: 5000,
  });
}
export async function initFan() {
  try {
    Object.assign(fan, JSON.parse(localStorage.getItem(storageKey) || "{}"));
  } catch {}
  if (!bridge?.initData) return;
  try {
    const { data, version, active } = await fanApi("load");
    if (version) Object.assign(fan, data);
    Object.assign(fan, { version, active, connected: true });
    localSave();
  } catch {
    fan.connected = false;
  }
}
export function saveFan() {
  localSave();
  document.dispatchEvent(new Event("preferences"));
  if (!fan.connected) return;
  const { teams, sports, reporters, alerts, followed, daily, spoiler } = fan;
  const values = structuredClone({ teams, sports, reporters, alerts, followed, daily, spoiler });
  sync = sync.then(async () => {
    if (!fan.connected) return;
    try {
      const result = await fanApi("save", "", values);
      fan.version = result.version;
      fan.active = result.active;
      toast("تنظیمات ذخیره شد");
    } catch {
      fan.connected = false;
      toast("همگام‌سازی انجام نشد. صفحه را دوباره باز کن.");
    }
  });
}
export function toggle(list, value) {
  const index = list.indexOf(value);
  if (index < 0) list.push(value);
  else list.splice(index, 1);
}
export function remember(field, item, remove = false) {
  const id = item.uid || keyFor(item);
  fan[field] = fan[field].filter((x) => (x.uid || keyFor(x)) !== id);
  if (!remove) fan[field].unshift(item);
  fan[field].length = Math.min(fan[field].length, 60);
  localSave();
}
export function saveButton(item, field = item.uid ? "videos" : "saved") {
  const has = () => fan[field].some((x) => (x.uid || keyFor(x)) === (item.uid || keyFor(item)));
  const label = () => (field === "likes" ? (has() ? "♥ پسندیدی" : "♡ پسند") : has() ? "✓ ذخیره شد" : "ذخیره");
  const button = actionButton(label(), () => {
    remember(field, item, has());
    button.textContent = label();
    button.setAttribute("aria-pressed", String(has()));
  });
  button.dataset.track = "save";
  button.setAttribute("aria-pressed", String(has()));
  return button;
}
export function share(text, url) {
  if (fan.connected) fanApi("event", "share").catch(() => {});
  if (navigator.share) return navigator.share({ text, url }).catch(() => {});
  (navigator.clipboard?.writeText?.bind(navigator.clipboard) || (() => Promise.reject()))(text + "\n" + url)
    .then(() => toast("پیوند کپی شد"))
    .catch(() => openSheet({ title: "اشتراک‌گذاری", content: h("textarea", { readonly: true }, text + "\n" + url) }));
}
export function choices(list, values, callback) {
  const wrap = h("div", { class: "fan-actions" });
  for (const [value, name] of values) {
    const button = actionButton(name, () => {
      toggle(list, value);
      button.setAttribute("aria-pressed", String(list.includes(value)));
      callback();
    });
    button.setAttribute("aria-pressed", String(list.includes(value)));
    wrap.append(button);
  }
  return wrap;
}
export function reminderControls(game) {
  if (!fan.connected || !fan.active)
    return h(
      "p",
      { class: "fan-note" },
      "برای دریافت اعلان، ربات را با /start شروع کن و از منوی آن وارد شو. اتصال حساب لازم است.",
    );
  const times = game ? [...(fan.alerts[game.uuid] || [])] : fan.followed;
  const options = [
    ["60", "یک ساعت قبل"],
    ["15", "۱۵ دقیقه قبل"],
    ["0", "شروع بازی"],
    ["video", "انتشار خلاصه"],
  ];
  return choices(times, options, () => {
    if (game) {
      if (times.length && !fan.alerts[game.uuid] && Object.keys(fan.alerts).length >= 100) {
        times.length = 0;
        return toast("برای ثبت یادآور جدید یکی از یادآورها را حذف کن");
      }
      if (times.length) fan.alerts[game.uuid] = times;
      else delete fan.alerts[game.uuid];
      remember("recent", game);
    }
    saveFan();
  });
}
export function bell(game) {
  const btn = actionButton(
    "🔔",
    () => openSheet({ title: "یادآور مسابقه", lead: game.title, content: reminderControls(game) }),
    "bell",
  );
  btn.dataset.track = "reminder";
  btn.setAttribute("aria-label", "یادآور " + game.title);
  return btn;
}
export function poll(game) {
  const box = h("section", { class: "fan-box" });
  const draw = (result = {}) => {
    const counts = [1, 2].map((n) => result.rows?.find((row) => row.value === n)?.n || 0);
    const total = counts[0] + counts[1];
    box.replaceChildren(h("h3", {}, "طرفدار کدوم تیمی؟"));
    [game.team1, game.team2].forEach((name, index) => {
      const percent = total ? Math.round((counts[index] * 100) / total) : 0;
      const button = actionButton(
        name + " · " + fa(percent) + "٪",
        async () => {
          if (!fan.connected) return toast("برای رأی دادن، اتصال حساب به ربات لازم است");
          try {
            draw(await fanApi("vote", game.uuid, index + 1));
          } catch {
            toast("رأی ثبت نشد. ممکن است رأی‌گیری پایان یافته باشد.");
          }
        },
        "poll-option",
      );
      button.style.setProperty("--pct", percent + "%");
      button.dataset.track = "vote";
      button.setAttribute("aria-pressed", String(result.mine === index + 1));
      box.append(button);
    });
    box.append(h("small", {}, fan.connected ? fa(total) + " رأی" : "رأی‌گیری با اتصال حساب فعال می‌شود"));
    if (result.mine) {
      const url = platform === "bale" ? "https://ble.ir/aparatsportbot/miniapp" : "https://t.me/aparatsportirbot";
      box.append(
        actionButton("اشتراک کارت هواداری", () =>
          shareCard(
            game,
            result.mine,
            "من طرفدار " + (result.mine === 1 ? game.team1 : game.team2) + " هستم! تو چی؟",
            url + "?startapp=match_" + game.uuid,
          ),
        ),
      );
    }
  };
  draw();
  if (fan.connected)
    fanApi("vote", game.uuid)
      .then(draw)
      .catch(() => {});
  return box;
}
export function gameRow(game) {
  if (game.status === "live" && Date.now() - Date.parse(game.startsAt.replace(" ", "T") + "+03:30") > 21600000)
    game = { ...game, status: "past" };
  const title = cleanTitle(game.title || game.team1 + " – " + game.team2);
  return h(
    "div",
    { class: "fan-game" },
    actionButton(title + " · " + clockLabel(game), () => go("match", { match: game })),
    matchStatus(game) === "soon" ? bell(game) : null,
  );
}
function shareCard(game, choice, text, url) {
  const canvas = h("canvas", { width: 960, height: 540, style: { width: "100%", borderRadius: "16px" } });
  const ctx = canvas.getContext("2d");
  if (!ctx) return share(text, url);
  const bg = ctx.createLinearGradient(0, 0, 960, 540);
  bg.addColorStop(0, "#082921");
  bg.addColorStop(1, "#226146");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 960, 540);
  ctx.strokeStyle = "#b5f67755";
  ctx.lineWidth = 3;
  for (const x of [0, 960]) {
    ctx.beginPath();
    ctx.arc(x, 270, 175, 0, 2 * Math.PI);
    ctx.stroke();
  }
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  const line = (value, y, size, color = "#fff") => {
    ctx.font = "bold " + size + "px Vazirmatn, sans-serif";
    ctx.fillStyle = color;
    ctx.fillText(value, 480, y, 750);
  };
  line("آپارات اسپرت   •   کارت هواداری", 84, 30);
  line("تیم من", 185, 36);
  line(choice === 1 ? game.team1 : game.team2, 288, 82, "#c0fa69");
  line(game.title, 393, 38);
  line("تو طرفدار کدوم تیمی؟", 477, 32, "#c0fa69");
  const content = h(
    "div",
    { class: "fan-page" },
    canvas,
    actionButton("اشتراک پیوند", () => share(text, url)),
  );
  openSheet({ title: "کارت هواداری", content });
  canvas.toBlob((blob) => {
    if (!blob) return;
    const files = [new File([blob], "fan.png", { type: "image/png" })];
    if (navigator.canShare?.({ files }))
      content.append(
        actionButton("اشتراک تصویر", () => navigator.share({ files, text: text + " " + url }).catch(() => {})),
      );
    else content.append(h("a", { class: "fan-action", download: "fan.png", href: canvas.toDataURL() }, "ذخیره تصویر"));
  });
}
