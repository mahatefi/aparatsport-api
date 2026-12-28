import { avatarEl, displayName, loadToday, loadVideos, state } from "./core.js";
import { fa } from "./format.js";
import { go, setRenderer } from "./router.js";
import { initTelegram, startParam, telegramUser } from "./tg.js";
import { closeSheet, h, icon, openSheet } from "./ui.js";
import { highlightsView } from "./views/highlights.js";
import { homeView } from "./views/home.js";
import { scheduleView } from "./views/schedule.js";
import { watchView } from "./views/watch.js";

/** The app's sections, in the order the bottom bar shows them. */
const TABS = [
  { route: "home", label: "خانه", icon: "house", view: homeView },
  { route: "schedule", label: "برنامه", icon: "calendar", title: "برنامه پخش", view: scheduleView },
  { route: "highlights", label: "خلاصه‌ها", icon: "clapper", title: "خلاصه بازی‌ها", view: highlightsView },
];
const WATCH = { route: "watch", title: "تماشای زنده", view: watchView };

let appbar = null;
let tabbar = null;
let viewEl = null;
let cleanup = null;
let current = null;

/** The app opens straight to its content: there is no sign-up and nothing is asked first. */
export function start(config) {
  state.config = config;
  state.user = telegramUser();
  initTelegram();

  appbar = h("header", { class: "appbar" });
  tabbar = h("nav", { class: "tabbar", "aria-label": "بخش‌های مینی‌اپ" });
  for (const tab of TABS) {
    tabbar.append(h("button", { class: "tab", type: "button", dataset: { route: tab.route, track: `tab_${tab.route}` }, onclick: () => select(tab.route) },
      icon(tab.icon), h("span", {}, tab.label)));
  }
  document.getElementById("app").append(appbar, tabbar);

  setRenderer(render);
  window.addEventListener("popstate", (event) => {
    if (closeSheet()) return;
    if (event.state?.route) render(event.state.route, event.state.params);
  });

  const requested = startParam() || new URLSearchParams(location.search).get("section");
  const route = TABS.some((tab) => tab.route === requested) ? requested : "home";
  history.replaceState({ route, params: {} }, "");
  render(route, {}, { entry: true });
  finishBoot();

  loadToday().catch(() => {});
  loadVideos().catch(() => {});
}

function select(route) {
  // Tapping the section that is already showing starts it over from the top.
  if (route === current) return window.scrollTo({ top: 0 });
  go(route);
}

function render(route, params = {}, { entry = false } = {}) {
  const index = TABS.findIndex((tab) => tab.route === route);
  const tab = route === WATCH.route ? WATCH : TABS[index] ?? TABS[0];
  if (!entry && tab.route === current) return;

  cleanup?.();
  cleanup = null;
  viewEl?.remove();
  current = tab.route;

  viewEl = h("main", { class: tab === WATCH ? "view view--watch" : "view", id: "view" });
  document.getElementById("app").append(viewEl);
  tabbar.hidden = tab === WATCH;
  for (const button of tabbar.children) button.setAttribute("aria-current", button.dataset.route === tab.route ? "page" : "false");
  renderAppbar(tab);
  window.scrollTo(0, 0);
  cleanup = tab.view(viewEl, params) ?? null;
}

function renderAppbar(tab) {
  appbar.replaceChildren();
  const heading = h("div", { class: "appbar__heading" });
  if (tab === WATCH) heading.append(h("button", { class: "icon-btn appbar__back", type: "button", "aria-label": "بازگشت", onclick: () => history.back() }, icon("arrowRight")));
  if (tab.title) heading.append(h("h1", { class: "appbar__title" }, tab.title));
  else heading.append(h("span", { class: "appbar__logo" },
    h("img", { src: "./assets/brand/logo-light.png", alt: "آپارات اسپرت" })));
  appbar.append(heading);

  const user = state.user;
  if (!user) return; // opened outside Telegram: there is no profile to show
  appbar.append(
    h(
      "button",
      { class: "profile-chip", type: "button", "aria-label": `پروفایل ${displayName(user)}`, onclick: openProfile },
      avatarEl(user),
      h("span", { class: "profile-chip__text" }, h("b", {}, displayName(user)), user.username ? h("small", {}, `@${user.username}`) : null),
    ),
  );
}

function openProfile() {
  const user = state.user;
  if (!user) return;
  const row = (label, value) => h("div", { class: "profile__row" }, h("span", {}, label), h("span", {}, value));
  openSheet({
    label: "پروفایل",
    content: h(
      "div",
      { class: "profile" },
      avatarEl(user),
      h("div", { class: "profile__name" }, displayName(user)),
      h("div", { class: "profile__username" }, user.username ? `@${user.username}` : "بدون نام کاربری"),
      user.id ? h("div", { class: "profile__rows" }, row("آیدی تلگرام", fa(user.id))) : null,
    ),
  });
}

function finishBoot() {
  const boot = document.getElementById("boot");
  if (!boot) return;
  boot.setAttribute("aria-hidden", "true");
  boot.classList.add("is-done");
  setTimeout(() => boot.remove(), 300);
}
