import { readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

const API = "https://www.aparatsport.ir/api/fa/v1/sport/sport";
const VIDEO_KEYS = ["aparat_vip_video", "aparat_sport_video", "aparat_sport_plus_video", "sport_last_football_video", "sport_last_other_video"];
const DATE_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit",
});
const output = process.argv[2] ?? process.cwd();

async function fetchFeed(action, params = {}) {
  const query = new URLSearchParams({ device_type: "website", ...params });
  const response = await fetch(`${API}/${action}?${query}`, {
    headers: { accept: "application/json", "user-agent": "aparatsport-feed-publisher/1.0" },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`${action} returned HTTP ${response.status}`);
  const payload = await response.json();
  return payload?.data ?? payload;
}

async function readPrevious(file) {
  try {
    return await readFile(join(output, file), "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return "";
    throw error;
  }
}

async function publish(file, data, previous) {
  const body = JSON.stringify(data) + "\n";
  if (body === previous) return;
  const path = join(output, file);
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, body);
  await rename(temporary, path);
}

function currentGroups(groups, date, yesterday) {
  if (!Array.isArray(groups)) return [];
  return groups.map((group) => {
    const matches = Array.isArray(group?.match_detail) ? group.match_detail : [];
    return {
      title: group?.title ?? "",
      type: group?.type ?? "match",
      match_detail: matches.filter((match) => {
        const starts = typeof match?.start_time === "string" && match.start_time.slice(0, 10);
        return match?.uuid && (starts === date || (group?.type === "live" && starts === yesterday));
      }),
    };
  }).filter((group) => group.match_detail.length > 0);
}

async function refreshToday() {
  const instant = new Date();
  const date = DATE_FORMAT.format(instant);
  const yesterday = DATE_FORMAT.format(new Date(instant.getTime() - 86_400_000));
  let groups = [];
  try {
    const home = await fetchFeed("get_home_data");
    groups = currentGroups(home?.match, date, yesterday);
  } catch (error) {
    console.warn(`Home feed unavailable: ${error.message}`);
  }
  if (!groups.length) {
    const daily = await fetchFeed("get_today_match_data").catch(() => []);
    groups = currentGroups(daily, date, yesterday);
  }
  if (!groups.length) {
    const matches = await fetchFeed("get_match_list_data", { date }).catch(() => []);
    groups = currentGroups([{ title: "برنامه پخش امروز", type: "match", match_detail: matches }], date, yesterday);
  }
  if (!groups.length) {
    const saved = JSON.parse((await readPrevious("schedule.json")) || "{}").days?.[date];
    const before = JSON.parse((await readPrevious("today.json")) || "[]");
    if (currentGroups(before, date, yesterday).some(g => g.match_detail.some(m => m.start_time.startsWith(date)))) return;
    groups = currentGroups([{ title:"برنامه پخش امروز", type:"match", match_detail:saved?.matches }], date, yesterday);
    if (!groups.length) throw new Error("No current matches returned; keeping the previous today.json.");
    await publish("today.json", groups.map(g => ({...g, feed_updated_at:saved.fetchedAt, from_schedule:true})), await readPrevious("today.json"));
    console.warn("Using saved schedule for " + date);
    return;
  }

  const file = "today.json";
  const previous = await readPrevious(file);
  if (previous && !groups.some((group) => group.type === "live")) {
    const before = JSON.parse(previous);
    const unchanged = Array.isArray(before) && before.every((group) => group.feed_updated_at) &&
      JSON.stringify(before.map(({ feed_updated_at, ...group }) => group)) === JSON.stringify(groups);
    if (unchanged) return;
  }
  const published = new Date().toISOString();
  await publish(file, groups.map((group) => ({ ...group, feed_updated_at: published })), previous);
  console.log(`Published ${groups.reduce((total, group) => total + group.match_detail.length, 0)} matches for ${date}.`);
}

async function refreshVideos() {
  const data = await fetchFeed("get_sport_video_list");
  const videos = Object.fromEntries(VIDEO_KEYS.map((key) => [
    key,
    Array.isArray(data?.[key]) ? data[key].filter((video) => /^[a-z0-9_-]+$/i.test(video?.uid ?? "")) : [],
  ]));
  const count = Object.values(videos).reduce((total, group) => total + group.length, 0);
  if (!count) throw new Error("No videos returned; keeping the previous videos.json.");
  const file = "videos.json";
  await publish(file, videos, await readPrevious(file));
  console.log(`Checked ${count} videos.`);
}

async function refreshWeek() {
  const file = "schedule.json";
  const previous = await readPrevious(file);
  const saved = previous ? JSON.parse(previous).days ?? {} : {};
  const now = new Date();
  const dates = Array.from({ length: 8 }, (_, index) =>
    DATE_FORMAT.format(new Date(now.getTime() + index * 86_400_000)));
  const days = {};
  let received = 0;
  for (let index = 0; index < dates.length; index += 3) {
    await Promise.all(dates.slice(index, index + 3).map(async (date) => {
      try {
        const data = await fetchFeed("get_match_list_data", { date });
        const matches = Array.isArray(data) ? data.filter((match) => match?.uuid &&
          match.start_time?.slice(0, 10) === date) : [];
        if (matches.length) {
          received++;
          days[date] = JSON.stringify(saved[date]?.matches) === JSON.stringify(matches)
            ? saved[date] : { fetchedAt: new Date().toISOString(), matches };
        } else if (saved[date]) days[date] = saved[date];
      } catch (error) {
        if (saved[date]) days[date] = saved[date];
        console.warn(`Schedule for ${date}: ${error.message}`);
      }
    }));
  }
  if (!Object.keys(days).length) throw new Error("No upcoming matches returned; keeping the previous schedule.json.");
  await publish(file, { days: Object.fromEntries(dates.filter((date) => days[date]).map((date) => [date, days[date]])) }, previous);
  console.log(`Received ${received} days, retained ${Object.keys(days).length} days.`);
}

const results = await Promise.allSettled([refreshVideos(), refreshWeek()]);
results.push(...await Promise.allSettled([refreshToday()]));
for (const result of results) {
  if (result.status === "rejected") console.error(result.reason.message);
}
if (results.every((result) => result.status === "rejected")) process.exitCode = 1;
