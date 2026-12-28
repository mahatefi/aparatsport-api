import { appPlatform } from "../tg.js?v=my7767fa";
import { api } from "../api.js?v=my7767fa";
import { canVote, follows, poll, gameRow, fan, actionButton } from "../fan.js?v=my7767fa";
import { dayMatches, loadToday, loadVideos, matchTitle, openMatch, sliderMatches, state } from "../core.js?v=my7767fa";
import { clockLabel, dateKey, fa, jalaliLabel, matchStatus, reporterName } from "../format.js?v=my7767fa";
import { go } from "../router.js?v=my7767fa";
import { SOCIAL_PATHS } from "../social.js?v=my7767fa";
import { openLink } from "../tg.js?v=my7767fa";
import { brandGlyph, emptyState, h, icon, skeleton } from "../ui.js?v=my7767fa";
import { externalLink, gameClubLogo, sectionHead, videoCard } from "./shared.js?v=my7767fa";

const AUTOPLAY_MS = 6000;
const RESUME_AFTER_MS = 8000;
const STRIP_SIZE = 8;
const REFRESH_MS = 60_000;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function homeView(container) {
  // One entrance on the first visit; coming back to the home page shows it at once.
  const entrance = !state.homeSeen;
  state.homeSeen = true;
  const block = (index) => (entrance ? { class: "rise", style: { "--i": String(index) } } : {});

  const track = h("div", { class: "hero__track" }, skeleton("skeleton--hero"));
  const dots = h("div", { class: "hero__dots" });
  const slider = createSlider(h("div", { class: "hero__viewport" }, track), track, dots);
  const featured = h("section", { ...block(0), class: `featured${entrance ? " rise" : ""}` },
    sectionHead("با گزارش فارسی"), slider.el, dots);
  let cards = new Map();

  const drawHero = () => {
    const slides = sliderMatches();
    featured.hidden = !slides.length;
    const next = new Map();
    for (const [position, match] of slides.entries()) {
      const key = match.uuid || match.id || match.title;
      const card = cards.get(key) ?? slide(match, position, slider.hold);
      card.onclick = () => openMatch(match);
      const live = matchStatus(match) === "live";
      card.querySelector(".hero__status").hidden = !live;
      card.setAttribute("aria-label", live ? `${card.dataset.label}، تماشای زنده` : card.dataset.label);
      next.set(key, card);
    }
    const nextCards = [...next.values()];
    const previousCards = [...cards.values()];
    if (nextCards.length !== previousCards.length || nextCards.some((card, index) => card !== previousCards[index])) {
      slider.setCards(...nextCards);
    }
    cards = next;
  };
  if (state.today) drawHero();

  // 2. Matches being broadcast right now, by the clock rather than by what the site groups as live.
  const favorites = h("div",{hidden:true});
  const important = h("div",{class:"fan-page",hidden:true});
  const programmes = h("div",{hidden:true});
  let selection = [];
  api("/api/selection").then(items=>{ selection=items; drawLive(); }).catch(()=>{});
  const liveSlot = h("div", { hidden: true });
  const drawLive = () => {
    const matches = dayMatches(state.today);
    const mine = matches.filter(follows);
    favorites.hidden = !mine.length && fan.teams.length > 0;
    favorites.replaceChildren(...(mine.length ? [sectionHead("بازی‌های من"),...mine.map(gameRow)] :
      [actionButton("♡  تیم‌های محبوبت را انتخاب کن",()=>go("profile",{section:"teams"}),"team-prompt")]));
    const pinned = selection.map(item=>({item,game:matches.find(m=>m.uuid===item.uuid)})).filter(row=>row.game);
    const picks = pinned.length ? pinned : matches.filter(m=>matchStatus(m)!=="past").sort((a,b)=>Number(b.persianReporter)-Number(a.persianReporter)).slice(0,3).map(game=>({game}));
    const vote = [...picks.map(row=>row.game),...matches].find(canVote);
    important.hidden = !picks.length && !vote;
    important.replaceChildren();
    if (picks.length) important.append(sectionHead(pinned.length?"منتخب تحریریه":"مسابقات منتخب امروز"),
      ...picks.map(({item,game})=>h("div",{class:"editor-pick"},
        item?.cover && !fan.spoiler ? h("img",{class:"match-cover",src:item.cover,alt:""}) : null,
        item?.category ? h("small",{},item.category) : null,gameRow(game),
        item?.description && !fan.spoiler ? h("p",{},item.description) : null)));
    if (vote) important.append(poll(vote));
    const live = matches.filter((match) => matchStatus(match) === "live");
    const upcoming = matches.filter((match) => matchStatus(match) === "soon").slice(0, 3);
    const empty = !matches.length && (state.today || state.todayFailed);
    const showUpcoming = !live.length && !picks.length && featured.hidden && upcoming.length;
    liveSlot.hidden = !(live.length || showUpcoming || empty);
    if (live.length) liveSlot.replaceChildren(matchSection(live, true));
    else if (showUpcoming) liveSlot.replaceChildren(matchSection(upcoming, false));
    else if (empty) liveSlot.replaceChildren(emptyState({
      icon: "calendar",
      title: "برنامهٔ امروز در دسترس نیست",
      action: ["تلاش دوباره", () => loadToday().catch(() => {})],
    }), externalLink(state.config.links.site, "btn btn--ghost", "برنامه در سایت آپارات اسپرت"));
  };
  if (state.today) drawLive();

  const stripSlot = h("div", { hidden: true });
  const drawStrip = () => {
    const videos = state.videos?.highlights ?? [];
    stripSlot.hidden = !(videos.length || state.videosFailed);
    const exclusive = state.videos?.exclusive || [];
    programmes.hidden = !exclusive.length;
    programmes.replaceChildren(sectionHead("برنامه‌های اختصاصی"),h("div",{class:"strip"},exclusive.slice(0,8).map(v=>videoCard(v,playInHighlights))));
    if (videos.length) {
      stripSlot.replaceChildren(
        sectionHead("خلاصه مسابقات",
          { moreLabel: "همه", track: "home_highlights", onMore: () => go("highlights") }),
        h("div", { class: "strip" }, ...videos.slice(0, STRIP_SIZE).map((video) => videoCard(video, playInHighlights))),
      );
    } else if (state.videosFailed) {
      stripSlot.replaceChildren(emptyState({
        icon: "clapper", title: "خلاصه‌ها دریافت نشدند",
        action: ["تلاش دوباره", () => loadVideos().catch(() => {})],
      }));
    }
  };
  if (state.videos) drawStrip();

  const social = (key, label) => {
    const url = key === "youtube" ? state.config.links.youtube : state.config.links.instagram;
    return h("a", { class: `social social--${key}`, href: url, dataset: { track: `social_${key}` }, onclick: (event) => { event.preventDefault(); openLink(url); } },
      h("span", { class: "social__logo" }, brandGlyph(SOCIAL_PATHS[key])),
      h("span", {}, label));
  };

  const date = jalaliLabel(dateKey());
  container.append(
    h(
      "section",
      { class: "page home" },
      h("section", { class: "home-intro" },
        h("div", {}, h("p", { class: "home-intro__date" }, `${date.weekday}، ${fa(date.day)} ${date.month}`),
          h("h1", {}, "بازی‌های امروز")),
        h("button", { class: "home-intro__link", type: "button", dataset: { track: "home_schedule" }, onclick: () => go("schedule") }, icon("calendar"), "برنامه")),
      featured,
      liveSlot,
      favorites,
      h("button", { ...block(1), class: `prize-panel${entrance ? " rise" : ""}`, type: "button", dataset: { track: "gameclub" }, "aria-label": "پیش‌بینی نتایج، ۱۰ میلیارد تومان جایزه", onclick: () => openLink(state.config.links.gameclub) },
        gameClubLogo(),
        h("span", { class: "prize-panel__kicker" }, "پیش‌بینی در گیم کلاب"),
        h("span", { class: "prize-panel__amount" }, h("span", { class: "prize-panel__number" }, "۱۰"), h("span", { class: "prize-panel__unit" }, "میلیارد تومان")),
        h("span", { class: "prize-panel__cta" }, "شرکت در پیش‌بینی", icon("chevronLeft"))),
      h("a",{class:"channel-tile",href:appPlatform()==="bale"?"https://ble.ir/aparatsport":"https://t.me/aparatsport",dataset:{track:"social_channel"},onclick:e=>{e.preventDefault();openLink(e.currentTarget.href);}},
        h("img",{src:"./assets/brand/ball.svg",alt:"",width:36,height:36}),h("span",{},h("strong",{},"کانال رسمی آپارات اسپرت"),h("small",{dir:"ltr"},"@aparatsport")),h("b",{},"مشاهده کانال",icon("chevronLeft"))),
      important,
      stripSlot,
      programmes,
      h("footer", { ...block(2), class: `footer${entrance ? " rise" : ""}` },
        h("p", { class: "footer__title" }, "آپارات اسپرت رو دنبال کن"),
        h("div", { class: "footer__social" }, social("youtube", "یوتیوب"), social("instagram", "اینستاگرام")),
      ),
    ),
  );

  const onToday = () => { drawHero(); drawLive(); };
  const onVideos = () => drawStrip();
  const refresh = () => { if (!document.hidden) loadToday().catch(() => {}); };
  const refreshTimer = setInterval(refresh, REFRESH_MS);
  document.addEventListener("today", onToday);
  document.addEventListener("videos", onVideos);
  document.addEventListener("visibilitychange", refresh);
  if (state.today) refresh();

  return () => {
    slider.destroy();
    clearInterval(refreshTimer);
    document.removeEventListener("today", onToday);
    document.removeEventListener("videos", onVideos);
    document.removeEventListener("visibilitychange", refresh);
  };
}

function slide(match, position, onSeen) {
  const label = [...new Set([match.league, matchTitle(match), match.persianReporter ? `گزارش ${reporterName(match.reporter)}` : "", `ساعت ${clockLabel(match)}`].filter(Boolean))]
    .join("، ");
  const fallback = () => h("span", { class: "hero__fallback" },
    h("small", {}, match.league), h("b", {}, matchTitle(match)), h("small", {}, reporterName(match.reporter)));
  const card = h("button", { class: "hero__card", type: "button", dataset: { label, track: "match_poster" } },
    h("span", { class: "hero__status live-pill", hidden: true }, "تماشای زنده"));
  if (!match.poster || fan.spoiler) {
    card.append(fallback());
    return card;
  }
  const image = h("img", { src: match.poster, alt: "", decoding: "async", loading: position ? "lazy" : "eager", draggable: "false" });
  card.prepend(image);
  const settle = () => card.classList.remove("is-loading");
  if (image.complete && image.naturalWidth) image.classList.add("is-loaded");
  else {
    card.classList.add("is-loading");
    // The strip does not move on before this poster has been seen.
    const seen = () => { if (card.classList.contains("is-active")) onSeen(); };
    image.addEventListener("load", () => { image.classList.add("is-loaded"); settle(); seen(); }, { once: true });
    image.addEventListener("error", () => { image.replaceWith(fallback()); settle(); seen(); }, { once: true });
  }
  return card;
}

function matchSection(matches, live) {
  return h("section", { class: "live" },
    sectionHead(live ? "در حال پخش" : "بازی‌های بعدی"),
    h("div", { class: "strip" }, ...matches.map((match) =>
      h("button", { class: "live-card", type: "button", dataset: { track: live ? "live_card" : "upcoming_card" }, onclick: () => openMatch(match) },
        h("span", { class: "live-card__top" }, h("span", { class: "live-card__time" }, "شروع ", clockLabel(match)),
          live ? h("span", { class: "live-card__go" }, icon("tv"), "تماشا") : null),
        h("b", {}, matchTitle(match)),
        h("small", {}, match.league),
        match.persianReporter ? h("span", { class: "reporter-tag" }, icon("mic"), `گزارش ${reporterName(match.reporter)}`) : null))));
}

/** The home strip hands the video over; the highlights screen starts it as soon as it is up. */
function playInHighlights(video) {
  state.pendingVideo = video;
  go("highlights");
}

/**
 * A strip the user can swipe or let advance on its own. Posters move with
 * `transform` only; a drag settles to the nearest one, or carries on in the
 * direction of the flick.
 */
function createSlider(viewport, track, dots) {
  let cards = [];
  let index = 0;
  let timer = null;
  let pausedUntil = 0;
  let dragging = false;
  let suppressClick = false;
  let startX = 0;
  let lastX = 0;
  let lastTime = 0;
  let dx = 0;
  let velocity = 0;

  const step = () => (cards[0]?.offsetWidth ?? 0) + Number.parseFloat(getComputedStyle(track).columnGap || 10);
  const direction = document.dir === "rtl" ? 1 : -1;
  const offsetOf = (card) => direction * card * step();
  const apply = (offset, settle) => {
    track.classList.toggle("is-settling", Boolean(settle));
    track.style.transform = `translateX(${offset}px)`;
  };
  const moveTo = (card, settle = true) => {
    index = Math.max(0, Math.min(cards.length - 1, card));
    apply(offsetOf(index), settle);
    for (const [position, slide] of cards.entries()) {
      const current = position === index;
      slide.classList.toggle("is-active", current);
      slide.tabIndex = current ? 0 : -1;
      dots.children[position].classList.toggle("is-active", current);
      dots.children[position].setAttribute("aria-current", String(current));
    }
    // The poster coming up next is fetched now, so it is there when it slides in.
    cards[index + 1]?.querySelector("img")?.setAttribute("loading", "eager");
  };
  const canAutoplay = () => !reducedMotion() && cards.length > 1 && !dragging && !document.hidden &&
    !viewport.contains(document.activeElement) && !dots.contains(document.activeElement) && Date.now() >= pausedUntil;
  /** Hold the next move for a while, e.g. until the poster on screen has finished loading. */
  const hold = () => { pausedUntil = Date.now() + RESUME_AFTER_MS; };

  function schedule() {
    clearInterval(timer);
    timer = setInterval(() => {
      if (canAutoplay()) moveTo((index + 1) % cards.length);
    }, AUTOPLAY_MS);
  }

  // Pointer capture would retarget the click to the viewport, so the drag is
  // followed on window instead and a plain tap still reaches the card button.
  const onDown = (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    dragging = true;
    suppressClick = false;
    startX = lastX = event.clientX;
    lastTime = performance.now();
    dx = 0;
    velocity = 0;
    track.classList.remove("is-settling");
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    pausedUntil = Date.now() + RESUME_AFTER_MS;
  };
  const onMove = (event) => {
    if (!dragging) return;
    dx = event.clientX - startX;
    velocity = (event.clientX - lastX) / Math.max(1, performance.now() - lastTime);
    lastX = event.clientX;
    lastTime = performance.now();
    suppressClick ||= Math.abs(dx) > 8;
    apply(offsetOf(index) + dx, false);
  };
  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    const width = viewport.clientWidth || 1;
    const flick = Math.abs(velocity) > 0.11 && Math.abs(dx) > 12;
    if (Math.abs(dx) > width * 0.18 || flick) moveTo(index + (dx * direction > 0 ? 1 : -1));
    else moveTo(index);
    pausedUntil = Date.now() + RESUME_AFTER_MS;
  };
  const onClickCapture = (event) => {
    if (!suppressClick) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  };
  const onVisibility = () => {
    if (!document.hidden) pausedUntil = Date.now() + 1000;
  };

  viewport.addEventListener("pointerdown", onDown);
  viewport.addEventListener("click", onClickCapture, true);
  document.addEventListener("visibilitychange", onVisibility);
  const resize = () => apply(offsetOf(index), false);
  window.addEventListener("resize", resize);

  return {
    el: viewport,
    hold,
    setCards(...next) {
      const active = next.indexOf(cards[index]);
      cards = next;
      track.replaceChildren(...cards);
      dots.hidden = cards.length < 2;
      dots.replaceChildren(...cards.map((_, position) =>
        h("button", { class: "hero__dot", type: "button", "aria-label": `اسلاید ${fa(position + 1)}`, onclick: () => { hold(); moveTo(position); } })));
      moveTo(active >= 0 ? active : index, false);
      schedule();
    },
    destroy() {
      clearInterval(timer);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", resize);
    },
  };
}
