/**
 * Shared state and the things every screen needs: the visitor, the feeds, the
 * VPN check and opening links. Imports no view, so views can import this freely.
 */
import { api } from "./api.js?v=my8lc7gq";
import { dateKey, matchStatus } from "./format.js?v=my8lc7gq";
import { go } from "./router.js?v=my8lc7gq";
import { isPreview, openLink } from "./tg.js?v=my8lc7gq";
import { h } from "./ui.js?v=my8lc7gq";

const BALL = "./assets/brand/ball.svg";
const SCHEDULE_TTL_MS = 2 * 60_000;

export const state = {
  config: null,
  /** The Telegram user opening the app, or null outside Telegram. */
  user: null,
  today: null,
  todayRequest: null,
  /** True when today's programme could not be fetched at all. */
  todayFailed: false,
  videos: null,
  videosRequest: null,
  videosFailed: false,
  /** A video chosen on the home page, to start playing once the highlights screen is up. */
  pendingVideo: null,
  schedule: new Map(),
  homeSeen: false,
};

export const displayName = (user) => [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() || user?.username || "کاربر";

const announce = (name) => document.dispatchEvent(new CustomEvent(name));

function loadOnce(dataKey, requestKey, path) {
  if (!state[requestKey]) {
    state[`${dataKey}Failed`] = false;
    state[requestKey] = api(path, { timeoutMs: 16_000 })
      .then((data) => {
        if (dataKey === "today" && data.date === state.today?.date &&
            !data.groups?.length && state.today.groups?.length) {
          state.today = { ...state.today, stale:true, groups:state.today.groups.map(g=>({...g,
            matches:g.matches.filter(m=>m.startsAt.startsWith(data.date)).map(m=>({...m,status:"unconfirmed"}))})) };
          return state.today;
        }
        state[dataKey] = data;
        return data;
      })
      .catch((error) => {
        if (dataKey === "today" && state.today?.date !== dateKey()) state.today = null;
        state[`${dataKey}Failed`] = true;
        throw error;
      })
      .finally(() => {
        state[requestKey] = null;
        announce(dataKey);
      });
  }
  return state[requestKey];
}

/** Today's programme; concurrent callers share one request. */
export const loadToday = () => loadOnce("today", "todayRequest", "/api/feed/today");

export const loadVideos = () => loadOnce("videos", "videosRequest", "/api/feed/videos");

/** An upcoming day's programme, remembered for a couple of minutes. */
export async function loadSchedule(date) {
  const cached = state.schedule.get(date);
  if (cached && Date.now() - cached.at < SCHEDULE_TTL_MS) return cached.data;
  const data = await api(`/api/feed/schedule?date=${encodeURIComponent(date)}`);
  if (data.groups?.length) state.schedule.set(date, { at: Date.now(), data });
  return data;
}

/** Ask only when entering the live player. An inconclusive check allows playback to try. */
export async function checkGeo() {
  const pose = isPreview() ? new URLSearchParams(location.search).get("geo") : null;
  try {
    const { isIran } = await api(`/api/geo${pose ? `?as=${encodeURIComponent(pose)}` : ""}`, { timeoutMs: 3500 });
    return isIran;
  } catch {
    return null;
  }
}

export const matchUrl = (match) =>
  state.config.links.matchPage.replace("{uuid}", encodeURIComponent(match.uuid));

export function openMatch(match) {
  if (match.uuid && matchStatus(match) === "live") return go("watch", { match });
  if (match.uuid) return go("match",{match});
  if (match.videoLink) openLink(match.videoLink);
}

/** Profile photo, or the first letter of the name when there is none. */
export function avatarEl(user) {
  const letter = displayName(user).charAt(0);
  const fallback = h("span", { class: "avatar avatar--fallback", "aria-hidden": "true" }, letter);
  if (!user?.photoUrl) return fallback;
  const image = h("img", { class: "avatar", alt: "", referrerpolicy: "no-referrer", decoding: "async" });
  image.addEventListener("error", () => image.replaceWith(fallback), { once: true });
  image.src = user.photoUrl;
  return image;
}

/** A team or league badge; the brand ball stands in when there is no logo. */
export function logoEl(src, className = "") {
  const image = h("img", { class: className, src: src || BALL, alt: "", loading: "lazy", decoding: "async" });
  image.addEventListener("error", () => { image.src = BALL; }, { once: true });
  return image;
}

/** "آرسنال - منچستر یونایتد" from "لیگ برتر انگلیس: آرسنال - منچستر یونایتد". */
export function matchTitle(match) {
  const title = match.title || [match.team1, match.team2].filter(Boolean).join(" - ");
  if (!match.league || !title.startsWith(match.league)) return title;
  return title.slice(match.league.length).replace(/^[\s:–-]+/u, "") || title;
}

/** All matches of a day, once each and by kick-off time. */
export function dayMatches(data) {
  const byUuid = new Map();
  for (const match of (data?.groups ?? []).flatMap((group) => group.matches)) {
    if (!byUuid.has(match.uuid || match.id)) byUuid.set(match.uuid || match.id, match);
  }
  return [...byUuid.values()].sort((a, b) => String(a.startsAt).localeCompare(String(b.startsAt)));
}

export function sliderMatches() {
  return dayMatches(state.today).filter((match) => match.persianReporter && matchStatus(match) !== "past");
}
