import { createFeeds } from "./feeds.js?v=my79tvuq";

const backend = "https://server-724c718f-b042-42f3-8119-fcb1932df4b0.eu-west1-a.arvancompute.ir:5600";
const site = "https://www.aparatsport.ir";
const sport = site + "/api/fa/v1/sport/sport/";
const raw = "https://raw.githubusercontent.com/mahatefi/aparatsport-api/main/";
const feeds = createFeeds({
  urls: {
    site: {
      today: sport + "get_home_data?device_type=website",
      schedule: sport + "get_match_list_data?date={date}&device_type=website",
      videos: sport + "get_sport_video_list?device_type=website",
    },
    fallback: { today: raw + "today.json", videos: raw + "videos.json", schedule: raw + "schedule.json" },
  },
  async fetchImpl(url, options) {
    if (!url.startsWith(raw)) return fetch(url, options);
    const local = new URL("../" + url.slice(raw.length), location.href);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
      if (response.ok) return response;
    } catch { /* The same feeds are published alongside the app. */ }
    return fetch(local, { signal: AbortSignal.timeout(4000) });
  },
});

const config = {
  botUsername: "aparatsportbot", devMode: false, scheduleDaysAhead: 7,
  links: {
    site, gameclub: site + "/gameclub", signin: site + "/signin", matchPage: site + "/m/{uuid}",
    youtube: "https://youtube.com/@aparatsport.official", instagram: "https://instagram.com/aparatsport.official",
  },
};

export async function api(path, { timeoutMs = 4500, method = "GET", body } = {}) {
  if (path === "/api/config") return config;
  const url = new URL(path, backend);
  if (method === "POST") {
    const response = await fetch(url,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body),
      credentials:"omit",signal:AbortSignal.timeout(timeoutMs)});
    if (!response.ok) throw new Error("account_unavailable");
    return response.json();
  }
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), credentials: "omit" });
    if (response.ok) {
      const data = await response.json();
      if (!url.pathname.startsWith("/api/feed/") || data.groups?.length) return data;
    }
  } catch { /* Network restrictions must not prevent the public feeds loading. */ }
  if (url.pathname === "/api/feed/today") return feeds.today();
  if (url.pathname === "/api/feed/videos") return feeds.videos();
  if (url.pathname === "/api/feed/schedule") return feeds.schedule(url.searchParams.get("date"));
  throw new Error("unavailable");
}
