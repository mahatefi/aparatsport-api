import { cleanTitle, fan, saveButton, remember, share, actionButton } from "../fan.js?v=my7767fa";
import { go } from "../router.js?v=my7767fa";
import { api } from "../api.js?v=my7767fa";
import { loadVideos, state } from "../core.js?v=my7767fa";
import { updatedLabel } from "../format.js?v=my7767fa";
import { emptyState, h, icon, skeleton } from "../ui.js?v=my7767fa";
import { externalLink, playerFrame, videoCard } from "./shared.js?v=my7767fa";

/** How long the embed gets to report that it loaded before we offer the site instead. */
const IFRAME_TIMEOUT_MS = 12_000;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const CATEGORIES = [
  { key: "football", label: "فوتبال" },
  { key: "other", label: "سایر ورزش‌ها" },
];

export function highlightsView(container) {
  const tabs = h("div", { class: "segmented" }, h("div", { class: "segmented__inner", role: "group", "aria-label": "دسته‌های ویدیو" }));
  const note = h("p", { class: "feed-note" });
  const grid = h("div", { class: "video-grid" });
  // The player pins to the top while the list scrolls, so the tabs step aside while it is open.
  const player = createPlayer({ onOpen: (open) => tabs.classList.toggle("is-set-aside", open) });

  const reelBar = h("div",{class:"fan-actions"});
  container.append(h("section", { class: "page" }, player.el, tabs,reelBar, note, grid));

  let activeKey = null;
  let active = true;

  function show(key) {
    const group = state.videos?.groups.find((item) => item.key === key);
    activeKey = key;
    for (const tab of tabs.firstElementChild.children) {
      const on = tab.dataset.key === key;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-pressed", String(on));
    }
    reelBar.replaceChildren();
    if (group?.videos.length) {
      const videos = group.videos;
      const resume = videos.findIndex(v=>v.uid===fan.history[0]?.uid);
      const reel = actionButton("تماشای عمودی",()=>go("reels",{videos}),"hot");
      reel.dataset.track = "reels";
      reelBar.append(reel);
      if(resume>=0) reelBar.append(actionButton("ادامه از آخرین ویدیو",()=>go("reels",{videos,index:resume})));
    }
    grid.replaceChildren(...(group?.videos.length
      ? group.videos.map((video) => videoCard(video, player.play))
      : [emptyState({ icon: "clapper", title: "هنوز ویدیویی در این دسته منتشر نشده" })]));
  }

  async function load({ retry = false } = {}) {
    if (!retry) grid.replaceChildren(...Array.from({ length: 4 }, () => skeleton("skeleton--card")));
    try {
      const data = await loadVideos();
      if (!active) return;
      tabs.hidden = false;
      note.textContent = data.stale ? (data.fetchedAt ? "آخرین فهرست دریافتی · "+updatedLabel(data.fetchedAt) : "آخرین فهرست دریافتی از آپارات اسپرت") : updatedLabel(data.fetchedAt);
      const pending = state.pendingVideo;
      state.pendingVideo = null;
      const requestedGroup = pending && data.groups.find((group) => group.videos.some((video) => video.uid === pending.uid));
      activeKey = requestedGroup?.key ?? activeKey ?? data.groups[0]?.key ?? CATEGORIES[0].key;
      tabs.firstElementChild.replaceChildren(...CATEGORIES.map((group) =>
        h("button", { class: "segment", type: "button", dataset: { key: group.key, track: "category" }, onclick: () => show(group.key) }, group.label)));
      show(activeKey);

      // A video picked on the home page starts as soon as its list is here.
      if (pending) player.play(pending);
    } catch {
      if (!active) return;
      tabs.hidden = true;
      grid.replaceChildren(emptyState({ icon: "refresh", title: "ویدیوها بارگیری نشدند", text: "اینترنتت رو بررسی کن و دوباره تلاش کن.", action: ["تلاش دوباره", () => load({ retry: true })] }));
    }
  }

  load();
  return () => { active = false; player.stop(); };
}

/** The direct video page stays available while the official embed is checked or played. */
function createPlayer({ onOpen } = {}) {
  const status = h("div", { class: "player__status", role: "status" });
  const frame = h("div", { class: "player__frame" }, status);
  const title = h("p", { class: "player__title" });
  const siteLink = externalLink("https://www.aparatsport.ir", "player__link",
    icon("external", { class: "icon icon--flip" }), "تماشا در آپارات اسپرت");
  siteLink.dataset.track = "video_site";
  const tools = h("div",{class:"fan-actions"});
  const el = h("div", { class: "player", hidden: true }, frame,tools,
    h("div", { class: "player__bar" }, title, siteLink,
      h("button", { class: "icon-btn", type: "button", "aria-label": "بستن پخش‌کننده", onclick: () => stop() }, icon("x"))));

  let timer = null;
  let request = 0;

  const showStatus = (...content) => {
    status.classList.remove("is-hidden");
    status.replaceChildren(...content);
  };

  async function play(video) {
    const id = ++request;
    clearTimeout(timer);
    frame.querySelector("iframe")?.remove();
    el.hidden = false;
    onOpen?.(true);
    frame.classList.remove("is-ready");
    remember("history",video);
    title.textContent = cleanTitle(video.title);
    tools.replaceChildren(saveButton(video),saveButton(video,"likes"),actionButton("اشتراک",()=>share(cleanTitle(video.title),video.watchUrl)));
    siteLink.hidden=false;
    siteLink.href = video.watchUrl;
    showStatus(h("span", { class: "spinner" }), h("p", {}, "در حال آماده‌سازی پخش…"));
    window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });

    const unavailable = () => {
      siteLink.hidden=true;
      frame.classList.remove("is-ready");
      const link = externalLink(video.watchUrl, "btn btn--primary", "تماشا در آپارات اسپرت");
      link.dataset.track = "video_site";
      showStatus(icon("play", { filled: true }), h("p", {}, "این ویدیو در سایت آپارات اسپرت پخش می‌شود."), link);
    };
    const result = await api(`/api/video-embed/${encodeURIComponent(video.uid)}`, { timeoutMs: 4500 }).catch(() => null);
    if (id !== request) return;
    if (result?.available !== true) return unavailable();

    const iframe = playerFrame(`پخش ${cleanTitle(video.title)}`);
    iframe.onload = () => {
      if (id !== request) return;
      clearTimeout(timer);
      frame.classList.add("is-ready");
      status.classList.add("is-hidden");
    };
    iframe.src = video.frame;
    frame.prepend(iframe);
    timer = setTimeout(() => {
      iframe.remove();
      unavailable();
    }, IFRAME_TIMEOUT_MS);
  }

  /** Also called when the visitor leaves the screen, so the sound stops. */
  function stop() {
    request += 1;
    clearTimeout(timer);
    frame.querySelector("iframe")?.remove();
    el.hidden = true;
    onOpen?.(false);
  }

  return { el, play, stop };
}
