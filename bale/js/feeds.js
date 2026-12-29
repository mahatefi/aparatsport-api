/**
 * What the screens show, read from Aparat Sport's own API, so the app is as
 * current as the site itself. The community feed is the fallback when the site
 * cannot be reached. Everything is cached in memory for a short while, and a
 * failed refresh keeps serving the last good copy.
 */

const TTL_MS = { today: 60_000, videos: 180_000, schedule: 120_000 };
const FETCH_TIMEOUT_MS = 4_000;
const BACKUP_LIVE_MAX_AGE_MS = 25 * 60_000;

export const isVideoUid = (uid) => /^[a-zA-Z0-9_-]+$/.test(uid);
const videoPageUrl = (uid) => `https://www.aparatsport.ir/v/${uid}`;
export const videoFrameUrl = (uid) => `${videoPageUrl(uid)}/iframe`;

/** The site's narrated football highlights also belong in the football tab. */
const VIDEO_TABS = [
  { key: "football", label: "فوتبال", sources: ["aparat_sport_video", "sport_last_football_video", "aparat_vip_video"] },
  { key: "other", label: "سایر ورزش‌ها", sources: ["aparat_sport_plus_video", "sport_last_other_video"] },
];
const HIGHLIGHT_TITLE = /خلاصه\s*بازی/u;

const text = (value) => (value == null ? "" : String(value)).trim();
const ORIGINAL_AUDIO = "گزارش اصلی";

function matchPoster(match) {
  const cdn = "https://static.cdn.asset.aparatsport.ir/agf/";
  const filename = text(match.cover_img_file_name);
  return [match.thumb_website_reserve, /^[\w.-]+\.(?:jpe?g|png|webp)$/i.test(filename) && cdn + filename,
    match.thumb_mobile_reserve, match.thumb_website, match.thumb_mobile]
    .find((url) => typeof url === "string" && /^https?:\/\//i.test(url) && !/live\.asset\.|\/preview\//i.test(url)) ?? "";
}

/** "2026-12-21" for the given instant, in Iran's clock. */
export function tehranDateKey(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Add days to a YYYY-MM-DD civil date without letting time zones get involved. */
export function shiftDateKey(key, days) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day) + days * 86_400_000).toISOString().slice(0, 10);
}

export function isDateKey(key) {
  return /^\d{4}-\d{2}-\d{2}$/.test(key) && shiftDateKey(key, 0) === key;
}

export function normalizeMatch(match) {
  const logos = match.other_info ?? {};
  const reporter = text(match.reporter_name);
  return {
    id: text(match.id),
    uuid: text(match.uuid),
    title: text(match.title),
    sport: text(match.f_tag_name?.[0]),
    league: text(match.league_f_tag_name ?? match.f_tag_name?.[1]),
    team1: text(match.team1_name),
    team2: text(match.team2_name),
    /** Wall-clock time in Tehran, e.g. "2026-12-21 23:30:07". Iran is fixed at UTC+3:30. */
    startsAt: text(match.start_time),
    time: text(match.start_time_hour_minute),
    reporter,
    persianReporter: match.language === "persian" || (reporter !== "" && reporter !== ORIGINAL_AUDIO),
    videoLink: text(match.video_link),
    logos: {
      league: text(logos.league_logo),
      home: text(logos.home_team_logo),
      away: text(logos.away_team_logo),
    },
    /** The official match poster. Teams, league, kick-off time and reporter are all on it. */
    poster: matchPoster(match),
  };
}

/**
 * Accepts the site's layouts: the home page's and the feed's groups of matches
 * (`match_detail`), or the plain list of one day's matches.
 */
export function normalizeSchedule(data) {
  if (!Array.isArray(data)) return { groups: [] };
  const groups = [];
  const loose = [];
  for (const item of data) {
    if (!item || typeof item !== "object") continue;
    if (Array.isArray(item.match_detail)) {
      groups.push({
        key: text(item.type) || `group-${groups.length}`,
        title: text(item.title),
        matches: item.match_detail.filter(Boolean).map(normalizeMatch).filter((match) => match.uuid || match.title)
          .map((match) => item.type === "live" ? { ...match, status: "live" } : match),
      });
    } else if (item.uuid || item.start_time) {
      loose.push(normalizeMatch(item));
    }
  }
  if (loose.length) {
    groups.push({ key: "matches", title: "برنامه پخش", matches: loose });
  }
  return { groups: groups.filter((group) => group.matches.length > 0) };
}

/** The reporter when the description is one ("گزارش: محمد نادی"); a synopsis is not a reporter. */
function reporterOf(description) {
  const value = text(description);
  const match = /^گزارش\s*[:\s\u200c]*(.+)$/u.exec(value);
  return match ? match[1].trim() : "";
}

export function normalizeVideo(video) {
  const uid = text(video.uid);
  return {
    uid,
    title: text(video.title),
    reporter: reporterOf(video.description),
    duration: Number(video.duration) || 0,
    /** "۹ ساعت پیش", as the site words it when it answers. */
    postedLabel: text(video.sdate),
    poster: text(video.medium_poster || video.big_poster || video.small_poster),
    posterSmall: text(video.small_poster || video.medium_poster || video.big_poster),
    frame: videoFrameUrl(uid),
    watchUrl: videoPageUrl(uid),
  };
}

const AGE_UNIT_MINUTES = { ثانیه: 1 / 60, دقیقه: 1, ساعت: 60, روز: 1440, هفته: 10_080, ماه: 43_200, سال: 525_600 };

/** "۵۰ دقیقه پیش" → 50. Labels that cannot be read sort last. */
export function ageMinutes(label) {
  const digits = String(label ?? "").replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
  const match = /(\d+)\s*(ثانیه|دقیقه|ساعت|روز|هفته|ماه|سال)/.exec(digits);
  if (!match) return Number.POSITIVE_INFINITY;
  return Number(match[1]) * (AGE_UNIT_MINUTES[match[2]] ?? Number.POSITIVE_INFINITY);
}

/** Two sport categories plus a selection of match highlights for the home page. */
export function normalizeVideos(data) {
  if (!data || typeof data !== "object") return { groups: [] };
  const unique = (videos) => {
    const seen = new Set();
    return videos.filter((video) => isVideoUid(video.uid) && !seen.has(video.uid) && seen.add(video.uid));
  };
  const from = (source) => Array.isArray(data[source])
    ? data[source].filter((video) => video && typeof video === "object").map(normalizeVideo)
    : [];
  const newestFirst = (a, b) => ageMinutes(a.postedLabel) - ageMinutes(b.postedLabel);
  const groups = VIDEO_TABS.map(({ key, label, sources }) => ({
    key,
    label,
    videos: unique(sources.flatMap(from)).sort(newestFirst),
  })).filter((group) => group.videos.length);
  const highlights = unique([
    ...groups.flatMap((group) => group.videos.filter((video) => HIGHLIGHT_TITLE.test(video.title))),
    ...from("aparat_vip_video"),
  ]).sort(newestFirst);
  const exclusive = unique(from("aparat_vip_video").filter(v=>!HIGHLIGHT_TITLE.test(v.title)));
  return { groups, ...(highlights.length && {highlights}), ...(exclusive.length && {exclusive}) };
}

export function createFeeds({ fetchImpl = fetch, now = () => Date.now(), urls, readCatalog = () => [] }) {
  const cache = new Map(); // key -> { data?, fetchedAt?, expires?, inflight? }

  async function fetchJson(url) {
    // Bound raw GitHub CDN staleness even around Tehran midnight.
    if (url?.startsWith("https://raw.githubusercontent.com/mahatefi/aparatsport-api/") && !url.includes("?")) {
      url += "?window=" + Math.floor(now() / 120000);
    }
    const response = await fetchImpl(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { accept: "application/json" },
    });
    if (!response.ok) throw new Error(`${url} responded ${response.status}`);
    const payload = await response.json();
    return payload?.data ?? payload;
  }

  /** Cached fetch: concurrent callers share one request; a failure serves the stale copy. */
  async function cached(key, url, ttlMs, validate) {
    const entry = cache.get(key);
    if (cache.size > 64) for (const [k,v] of cache) if (!v.inflight && now()-v.fetchedAt > 86400000) cache.delete(k);
    const time = now();
    if (entry?.data !== undefined && entry.expires > time) {
      return { data: entry.data, fetchedAt: entry.fetchedAt, stale: false };
    }
    if (entry?.inflight) return entry.inflight;

    const inflight = fetchJson(url).then((data) => {
      if (!validate(data)) throw new Error(`Unexpected feed response from ${new URL(url).hostname}`);
      return data;
    }).then(
      (data) => {
        cache.set(key, { data, fetchedAt: time, expires: time + ttlMs });
        return { data, fetchedAt: time, stale: false };
      },
      (error) => {
        if (entry?.data !== undefined) cache.set(key, { ...entry, inflight: undefined });
        else cache.delete(key);
        if (entry?.data !== undefined) return { data: entry.data, fetchedAt: entry.fetchedAt, stale: true };
        throw error;
      },
    );
    cache.set(key, { ...entry, inflight });
    return inflight;
  }

  const todayKey = () => tehranDateKey(new Date(now()));
  const isSchedule = (data) => Array.isArray(data) && (data.length === 0 ||
    data.some((item) => Array.isArray(item?.match_detail) || item?.uuid || item?.start_time));
  const isHome = (data) => isSchedule(data) || isSchedule(data?.match);
  const isVideos = (data) => VIDEO_TABS.some(({ sources }) => sources.some((key) => Array.isArray(data?.[key])));

  /**
   * Today from the site's home page. Its reporter information is the most
   * complete, and it carries the matches the site itself features up top.
   */
  async function siteToday(date, url = urls.site.today) {
    const { data, fetchedAt, stale } = await cached(`site:today:${date}:${url}`, url, TTL_MS.today, isHome);
    const groups = normalizeSchedule(Array.isArray(data?.match) ? data.match : data).groups
      .map(group => ({ ...group, matches: group.matches.filter(m => m.startsAt.startsWith(date) ||
        (m.status === "live" && m.startsAt.startsWith(shiftDateKey(date,-1)) && now()-fetchedAt < BACKUP_LIVE_MAX_AGE_MS)) }))
      .filter(group => group.matches.length);
    const byUuid = new Map(groups.flatMap((group) => group.matches).map((match) => [match.uuid, match]));
    const featured = (Array.isArray(data?.slider) ? data.slider : [])
      .map((slide) => byUuid.get(text(slide?.uuid)))
      .filter(Boolean);
    return { date, source: "site", fetchedAt, stale, groups, featured };
  }

  /** Any single day, as a plain list of matches. */
  async function siteDay(date) {
    const { data, fetchedAt, stale } = await cached(`site:day:${date}`, urls.site.schedule.replace("{date}", date), TTL_MS.schedule, isSchedule);
    const groups = normalizeSchedule(data).groups.map(group => ({ ...group,
      matches: group.matches.filter(m => m.startsAt.startsWith(date)) })).filter(g => g.matches.length);
    return { date, source: "site", fetchedAt, stale, featured: [], groups };
  }

  async function feedToday(date) {
    const { data, fetchedAt } = await cached("feed:today:" + date, urls.fallback.today, TTL_MS.today, isSchedule);
    const time = now();
    const yesterday = shiftDateKey(date, -1);
    const times = new Map();
    const matches = data.flatMap((item) => Array.isArray(item?.match_detail) ? item.match_detail.map((match) => {
      const published = Date.parse(item.feed_updated_at);
      const fresh = published <= time && time - published <= BACKUP_LIVE_MAX_AGE_MS;
      const status = item.type === "live" && fresh ? "live" : "unconfirmed";
      if (match?.uuid && published <= time) times.set(String(match.uuid), published);
      return match ? { ...match, backupStatus: status } : null;
    }) : [{ ...item, backupStatus: "unconfirmed" }]).filter((match) => {
      const day = text(match?.start_time).slice(0, 10);
      return day === date || (day === yesterday && match?.backupStatus === "live");
    });
    const safeGroups = (status, title) => {
      const entries = matches.filter((match) => match.backupStatus === status).map(normalizeMatch)
        .filter((match) => match.uuid || match.title).map((match) => ({ ...match, status }));
      return entries.length ? [{ key: status === "live" ? "live" : "matches", title, matches: entries }] : [];
    };
    const groups = [...safeGroups("live", "در حال پخش"), ...safeGroups("unconfirmed", "برنامه پخش")];
    const publishedAt = Math.max(0, ...groups.flatMap((group) => group.matches.map((match) => times.get(match.uuid) ?? 0)));
    return { date, source: "feed", fetchedAt: publishedAt || fetchedAt, stale: true, featured: [], groups };
  }

  async function siteVideos() {
    const { data, fetchedAt, stale } = await cached("site:videos", urls.site.videos, TTL_MS.videos, isVideos);
    return { source: "site", fetchedAt, stale, ...normalizeVideos(data) };
  }

  async function feedDay(date) {
    const { data, fetchedAt } = await cached("feed:schedule:" + todayKey(), urls.fallback.schedule, TTL_MS.schedule,
      (payload) => payload?.days && typeof payload.days === "object" && !Array.isArray(payload.days));
    const day = data.days[date];
    const matches = Array.isArray(day?.matches) ? day.matches.filter((match) =>
      text(match?.start_time).slice(0, 10) === date) : [];
    return {
      date, source: "feed", fetchedAt: Date.parse(day?.fetchedAt) || fetchedAt,
      stale: true, featured: [], ...normalizeSchedule(matches),
    };
  }

  async function feedVideos() {
    const { data, fetchedAt } = await cached("feed:videos", urls.fallback.videos, TTL_MS.videos, isVideos);
    return { source: "feed", fetchedAt, stale: true, ...normalizeVideos(data) };
  }

  /** Prefer content, retaining a legitimate empty response when no source has any. */
  async function firstPopulated(sources) {
    let lastError;
    let empty;
    for (const source of sources) {
      try {
        const result = await source();
        if (result.groups.length) return result;
        empty ??= result;
      } catch (error) {
        lastError = error;
      }
    }
    if (empty) return empty;
    throw lastError;
  }

  // Never reuse a previous date or a cached live flag as evidence of a broadcast.
  const saved = new Map();
  function fallback(date, rows, fetchedAt = null) {
    const matches = rows.filter(m => m.startsAt?.startsWith(date)).map(m => ({...m,status:"unconfirmed"}));
    return {date, source:"cache", stale:true, fetchedAt, featured:[],
      groups: matches.length ? [{key:"matches", title:"برنامه پخش", matches}] : []};
  }

  async function programme(date, current) {
    let empty, failure, stale;
    function inspect(result) {
      if (!result.groups.length) { empty ??= result; return; }
      if (result.source === "site" && result.stale) { stale = result; return; }
      const rows = result.groups.flatMap(g => g.matches).filter(m => m.startsAt.startsWith(date));
      if (rows.length) saved.set(date, {rows, at:result.fetchedAt});
      return result;
    }
    for (const key of saved.keys()) if (key < todayKey()) saved.delete(key);
    try {
      const first = inspect(await (current ? siteToday(date) : siteDay(date)));
      if (first) return first;
    } catch (e) { failure = e; }

    // One timeout window for all secondary sources, preserving priority.
    const sources = current ? [feedToday(date), siteDay(date)] : [];
    if (current && urls.site.today.endsWith("/get_home_data?device_type=website")) {
      sources.unshift(siteToday(date, urls.site.today.replace("get_home_data?device_type=website","get_today_match_data")));
    }
    if (urls.fallback.schedule) sources.push(feedDay(date));
    const pending = sources.map(source => source.catch(error => ({error})));
    for (const candidate of pending) {
      const result = await candidate;
      if (result.error) { failure = result.error; continue; }
      if (current && result.source === "feed") {
        for (const group of result.groups) for (const m of group.matches) m.status ??= "unconfirmed";
      }
      const day = inspect(result);
      if (day) return day;
    }
    const last = saved.get(date);
    const copy = fallback(date, last?.rows ?? stale?.groups.flatMap(g=>g.matches) ?? readCatalog(date), last?.at ?? stale?.fetchedAt);
    if (copy.groups.length) return copy;
    if (empty) return empty;
    if (stale) return copy;
    throw failure;
  }

  const today = async () => {
    const date = todayKey();
    const day = await programme(date, true);
    return date === todayKey() ? day : programme(todayKey(), true);
  };

  return {
    today,

    videos: () => firstPopulated([siteVideos, feedVideos]),

    async schedule(date) {
      if (date === todayKey()) return today();
      return programme(date, false);
    },
  };
}
