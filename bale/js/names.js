export const key = (value) =>
  String(value || "")
    .normalize("NFKC")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\s‌‍ـ\u200e\u200f\u064b-\u065f-]/g, "")
    .toLowerCase();
export function canonical(list) {
  const found = new Map();
  for (const entry of list) {
    const value = entry?.trim().replace(/^[‌‍]+|[‌‍]+$/g, "");
    if (value && value !== "غیره" && key(value) && !found.has(key(value))) found.set(key(value), value);
  }
  return found;
}
export function voices(value) {
  return String(value || "")
    .split(/[,،/]| +[-–] +/)
    .map((x) => x.trim())
    .filter(
      (x) => x && !/^(انگلیسی|عربی|فارسی|گزارش اصلی|بدون گزارش|زبان اصلی|اصلی|گزارش انگلیسی|گزارش عربی)$/.test(x),
    );
}
export const hasVoice = (game, name) => voices(game.reporter).some((v) => key(v) === key(name));
export const hasTeam = (game, name) => [game.team1, game.team2].some((v) => key(v) === key(name));
