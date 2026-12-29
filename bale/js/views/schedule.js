import { bell } from "../fan.js?v=my8lc7gq";
import { go } from "../router.js?v=my8lc7gq";
import { dayMatches, loadSchedule, loadToday, logoEl, matchTitle, openMatch, state } from "../core.js?v=my8lc7gq";
import { clockLabel, dateKey, fa, jalaliLabel, matchStatus, reporterName, shiftDateKey } from "../format.js?v=my8lc7gq";
import { h, icon, emptyState, skeleton } from "../ui.js?v=my8lc7gq";

export function scheduleView(container, params = {}) {
  let dispose;
  function mount() {
    dispose?.();
    container.replaceChildren();
    dispose = renderSchedule(container, params, mount);
  }
  mount();
  const refresh = () => { if (!document.hidden) dispose.refresh(); };
  const timer = setInterval(refresh, 60000);
  document.addEventListener("visibilitychange",refresh);
  return () => {
    dispose();
    clearInterval(timer);
    document.removeEventListener("visibilitychange",refresh);
  };

}

function renderSchedule(container, params, mount) {
  const today = dateKey();
  const days = Array.from({ length: (state.config.scheduleDaysAhead ?? 7) + 1 }, (_, offset) => {
    const label = jalaliLabel(shiftDateKey(today, offset));
    return {
      key: shiftDateKey(today, offset),
      top: offset === 0 ? "امروز" : offset === 1 ? "فردا" : label.weekday,
      bottom: `${fa(label.day)} ${label.month}`,
    };
  });

  const note = h("span", { class: "feed-note" });
  const chips = h("div", { class: "days", role: "group", "aria-label": "انتخاب روز" });
  const list = h("div", { class: "matches" });

  chips.append(...days.map((day, position) =>
    h("button", { class: "day", type: "button", dataset: { position: String(position), track: "schedule_day" }, "aria-pressed": "false", onclick: () => showDay(position) },
      h("span", { class: "day__wd" }, day.top),
      h("span", { class: "day__date" }, day.bottom))));

  container.append(h("section", { class: "page" },
    chips,
    note,
    list,
  ));

  let selected = -1;
  let pending = 0;

  async function showDay(position, { retry = false } = {}) {
    if (position === selected && !retry) return;
    const ticket = ++pending;
    selected = position;
    for (const chip of chips.children) {
      const on = Number(chip.dataset.position) === position;
      chip.classList.toggle("is-active", on);
      chip.setAttribute("aria-pressed", String(on));
    }
    if (!retry || !list.querySelector(".match-row")) {
      note.textContent = "";
      list.replaceChildren(...Array.from({ length: 5 }, () => skeleton("skeleton--row")));
    }
    try {
      const data = position === 0 ? await loadToday() : await loadSchedule(days[position].key);
      if (pending !== ticket) return; // the visitor moved on while loading
      note.textContent = data.stale ? "ممکن است زمان پخش تغییر کرده باشد" : "";
      list.replaceChildren(...timeline(data, position));
      if (!retry) focusMatch(params.focus);
    } catch {
      if (pending !== ticket) return;
      if (retry && list.querySelector(".match-row")) return;
      list.replaceChildren(emptyState({ icon: "refresh", title: "برنامه بارگیری نشد", text: "اینترنتت رو بررسی کن و دوباره تلاش کن.", action: ["تلاش دوباره", () => showDay(position, { retry: true })] }));
    }
  }

  /** What is still to come, in kick-off order; what has finished follows, latest first. */
  function timeline(data, position) {
    const matches = dayMatches(data);
    if (!matches.length) {
      return [emptyState({
        icon: "calendar",
        title: position === 0 ? "امروز برنامه‌ای ثبت نشده" : "برنامه این روز هنوز منتشر نشده",
        text: "آپارات اسپرت برنامه رو معمولاً چند ساعت قبل از شروع مسابقات ثبت می‌کنه. بعداً دوباره سر بزن.",
      })];
    }
    const finished = matches.filter((match) => matchStatus(match) === "past").reverse();
    return [
      ...matches.filter((match) => matchStatus(match) !== "past").map(match=>h("div",{class:"match-wrap"},matchRow(match),bell(match))),
      ...(finished.length ? [h("h2", { class: "matches__divider" }, "پایان یافته"), ...finished.map(matchRow)] : []),
    ];
  }

  /** Arrived through a deep link: bring that match into view. */
  function focusMatch(id) {
    if (!id) return;
    const row = list.querySelector(`[data-id="${CSS.escape(String(id))}"]`);
    if (!row) return;
    row.scrollIntoView({ block: "center" });
  }

  showDay(0);
  const cleanup = () => { pending++; };
  cleanup.refresh = () => {
    if (today !== dateKey()) return mount();
    if (selected === 0 || !list.querySelector(".match-row")) showDay(selected,{retry:true});
  };
  return cleanup;
}

function matchRow(match) {
  const status = matchStatus(match);
  const teams = [match.team1, match.team2].filter((name) => name && name !== "غیره");
  const bothBadges = Boolean(match.logos?.home && match.logos?.away) && teams.length === 2;
  // A one-off event such as a final is titled after its league: say it once.
  const title = matchTitle(match);
  const sameAsLeague = title === match.league;
  const name = [...new Set([clockLabel(match), match.league, title].filter(Boolean))].join("، ");
  const badge = (src) => (src ? logoEl(src) : null);
  return h("button", { class: `match-row is-${status}`, type: "button", dataset: { id: match.id || match.uuid, track: "match_row" }, "aria-label": name, onclick: () => match.uuid ? go("match",{match}) : openMatch(match) },
    h("span", { class: "match-row__clock" },
      h("b", {}, clockLabel(match)),
      status === "live" ? h("span", { class: "live-pill" }, "زنده") : null,
      status === "past" ? h("span", { class: "match-row__state" }, "پایان") : null),
    h("span", { class: "match-row__body" },
      sameAsLeague ? null : h("span", { class: "match-row__league" }, badge(match.logos?.league), h("span", {}, match.league)),
      h("span", { class: "match-row__title" },
        bothBadges
          ? [badge(match.logos.home), h("span", {}, teams[0]), h("span", { class: "match-row__sep", "aria-hidden": "true" }, "−"), badge(match.logos.away), h("span", {}, teams[1])]
          : h("span", {}, title)),
      match.persianReporter ? h("span", { class: "reporter-tag" }, icon("mic"), `گزارش ${reporterName(match.reporter)}`) : null),
    h("span", { class: "match-row__go", "aria-hidden": "true" }, icon("play", { filled: true })));
}
