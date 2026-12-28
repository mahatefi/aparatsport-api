const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const TEHRAN = "Asia/Tehran";

/** Replace Latin digits with Persian ones. */
export const fa = (value) => String(value ?? "").replace(/\d/g, (digit) => FA_DIGITS[Number(digit)]);

const toMap = (formatter, date) =>
  Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));

/** YYYY-MM-DD of an instant on Iran's clock. */
export function dateKey(date = new Date()) {
  const parts = toMap(new Intl.DateTimeFormat("en-US", { timeZone: TEHRAN, year: "numeric", month: "2-digit", day: "2-digit" }), date);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** Add days to a YYYY-MM-DD civil date, without letting time zones get involved. */
export function shiftDateKey(key, days) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day) + days * 86_400_000).toISOString().slice(0, 10);
}

const MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const WEEKDAYS = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];

/** How a civil date reads in Persian: weekday, Jalali day number and Jalali month. */
export function jalaliLabel(dateKeyLike) {
  const [year, month, day] = dateKeyLike.split("-").map(Number);
  // 04:00 UTC is still the same civil day in every real time zone.
  const date = new Date(Date.UTC(year, month - 1, day, 4));
  const parts = toMap(new Intl.DateTimeFormat("en-US-u-ca-persian", { year: "numeric", month: "numeric", day: "numeric" }), date);
  return {
    weekday: WEEKDAYS[date.getUTCDay()],
    day: Number(parts.day),
    month: MONTHS[Number(parts.month) - 1],
    year: Number(parts.relatedYear ?? parts.year),
  };
}

/** Instant of a Tehran wall-clock time such as "2026-12-20 16:00:52". Iran is fixed at UTC+03:30. */
export function parseTehran(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(value ?? "");
  if (!match) return null;
  return new Date(`${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6] ?? "00"}+03:30`);
}

/** "۲۰:۰۰" from a match, in Persian digits. */
export function clockLabel(match) {
  const time = match.time || match.startsAt?.slice(11, 16) || "";
  return fa(time);
}

/** "۱۸:۳۰" for an instant, on Iran's clock. */
export function tehranClock(ms) {
  if (!ms) return "";
  const parts = toMap(new Intl.DateTimeFormat("en-US", { timeZone: TEHRAN, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }), new Date(ms));
  return fa(`${parts.hour}:${parts.minute}`);
}

/** When a feed was last fetched, for the visitor to see the data is current. */
export const updatedLabel = (ms) => (ms ? `به‌روزرسانی ${tehranClock(ms)}` : "");

/** How long a broadcast is assumed to run, used to tell live from finished. */
const MATCH_LENGTH_MS = 2 * 3600_000 + 15 * 60_000;

export function matchStatus(match, now = Date.now()) {
  if (match.status === "live") return "live";
  const start = parseTehran(match.startsAt)?.getTime();
  if (!start || now < start) return "soon";
  return now < start + MATCH_LENGTH_MS ? (match.status === "unconfirmed" ? "unconfirmed" : "live") : "past";
}

/** "۱۴:۳۶" or "۱:۰۲:۱۰" from a number of seconds. */
export function durationLabel(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  const pad = (value) => String(value).padStart(2, "0");
  return fa(hours ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${minutes}:${pad(rest)}`);
}

/** The reporter's name, without the "، انگلیسی" note about other audio tracks. */
export function reporterName(reporter) {
  return String(reporter ?? "")
    .split(/[،,]/)
    .map((part) => part.trim())
    .filter((part) => part && !/^(انگلیسی|orig(inal)?)$/i.test(part))
    .join("، ");
}
