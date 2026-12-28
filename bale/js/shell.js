import { api } from "./api.js?v=my79tvuq";
import { avatarEl, displayName, loadToday, loadVideos, state } from "./core.js?v=my79tvuq";
import { dayMatches } from "./core.js?v=my79tvuq";
import { liveView,profileView,matchView,reels } from "./views/club.js?v=my79tvuq";

import { fa, matchStatus } from "./format.js?v=my79tvuq";
import { go, setRenderer } from "./router.js?v=my79tvuq";
import { initTelegram, startParam, telegramUser } from "./tg.js?v=my79tvuq";
import { closeSheet, h, icon } from "./ui.js?v=my79tvuq";
import { highlightsView } from "./views/highlights.js?v=my79tvuq";
import { homeView } from "./views/home.js?v=my79tvuq";
import { scheduleView } from "./views/schedule.js?v=my79tvuq";
import { watchView } from "./views/watch.js?v=my79tvuq";

/** The app's sections, in the order the bottom bar shows them. */
const TABS = [
  { route: "home", label: "خانه", icon: "house", view: homeView },
  { route: "schedule", label: "برنامه", icon: "calendar", title: "برنامه پخش", view: scheduleView },
  { route:"live",label:"زنده",icon:"tv",title:"پخش زنده",view:liveView },
  { route: "highlights", label: "خلاصه‌ها", icon: "clapper", title: "خلاصه بازی‌ها", view: highlightsView },
  { route:"profile",label:"پروفایل",icon:"profile",title:"پروفایل من",view:profileView },
];
const WATCH = { route: "watch", title: "تماشای زنده", view: watchView };

const DETAIL = [WATCH,{route:"match",title:"مرکز مسابقه",view:matchView},{route:"reels",title:"تماشای عمودی",view:reels}];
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

  const badge = h("small",{class:"live-count",hidden:true});
  tabbar.children[2].append(badge);
  document.addEventListener("today",()=>{
    const count = dayMatches(state.today).filter(m=>matchStatus(m)==="live").length;
    badge.hidden = !count;
    badge.textContent = fa(count);
  });
  setRenderer(render);
  window.addEventListener("popstate", (event) => {
    if (closeSheet()) return;
    if (event.state?.route) render(event.state.route, event.state.params);
  });

  const requested = startParam() || new URLSearchParams(location.search).get("section");
  const profile = ["teams","reminders"].includes(requested);
  const route = profile ? "profile" : TABS.some(tab=>tab.route===requested) ? requested : "home";
  const params = {section:requested};
  history.replaceState({route,params},"");
  render(route,params,{entry:true});
  finishBoot();

  loadToday().catch(()=>null).then(async data=>{
    if (requested?.startsWith("match_")) {
      const match = dayMatches(data).find(m=>m.uuid===requested.slice(6)) || await api("/api/match/"+encodeURIComponent(requested.slice(6))+"/summary").catch(()=>null);
      if (match && current===route) go("match",{match});
    }
  }).catch(()=>{});
  loadVideos().then(data=>{
    if (current===route && requested?.startsWith("video_")) {
      state.pendingVideo = [...data.groups.flatMap(g=>g.videos),...(data.highlights||[])].find(v=>v.uid===requested.slice(6));
      go("highlights");
    }
  }).catch(()=>{});
}

function select(route) {
  // Tapping the section that is already showing starts it over from the top.
  if (route === current) return window.scrollTo({ top: 0 });
  go(route);
}

function render(route, params = {}, { entry = false } = {}) {
  const index = TABS.findIndex((tab) => tab.route === route);
  const tab = DETAIL.find(view=>view.route===route) ?? TABS[index] ?? TABS[0];
  if (!entry && tab.route === current && !DETAIL.includes(tab) && !params.section) return;

  cleanup?.();
  cleanup = null;
  viewEl?.remove();
  current = tab.route;

  viewEl = h("main", { class: tab === WATCH ? "view view--watch" : "view", id: "view" });
  document.getElementById("app").append(viewEl);
  tabbar.hidden = DETAIL.includes(tab);
  for (const button of tabbar.children) button.setAttribute("aria-current", button.dataset.route === tab.route ? "page" : "false");
  renderAppbar(tab);
  window.scrollTo(0, 0);
  cleanup = tab.view(viewEl, params) ?? null;
}

function renderAppbar(tab) {
  appbar.replaceChildren();
  const heading = h("div", { class: "appbar__heading" });
  if (DETAIL.includes(tab)) heading.append(h("button", { class: "icon-btn appbar__back", type: "button", "aria-label": "بازگشت", onclick: () => history.back() }, icon("arrowRight")));
  if (tab.title) heading.append(h("h1", { class: "appbar__title" }, tab.title));
  else heading.append(h("span", { class: "appbar__logo" },
    h("img", { src: "./assets/brand/logo-light.png", alt: "آپارات اسپرت" })));
  appbar.append(heading);

  if (!DETAIL.includes(tab)) appbar.append(h("button",{class:"icon-btn","aria-label":"یادآورها",onclick:()=>go("profile",{section:"reminders"})},"🔔"));
  const user = state.user;
  if (!user || tab.route === 'profile') return;
  appbar.append(
    h(
      "button",
      { class: "profile-chip", type: "button", "aria-label": `پروفایل ${displayName(user)}`, onclick: ()=>go("profile") },
      avatarEl(user),
      h("span", { class: "profile-chip__text" }, h("b", {}, displayName(user)), user.username ? h("small", {}, `@${user.username}`) : null),
    ),
  );
}

function finishBoot() {
  const boot = document.getElementById("boot");
  if (!boot) return;
  boot.setAttribute("aria-hidden", "true");
  boot.classList.add("is-done");
  setTimeout(() => boot.remove(), 300);
}
