import {
  actionButton as button,
  bell,
  canVote,
  choices,
  cleanTitle,
  fan,
  fanApi,
  gameRow,
  poll,
  reminderControls,
  saveButton,
  saveFan,
  share,
  toast,
  toggle,
  remember,
} from "../fan.js?v=my8lc7gq";
import seed from "../directory.js?v=my8lc7gq";
import { key, canonical, voices, hasVoice } from "../names.js?v=my8lc7gq";
let directory = seed;
import { dayMatches, loadToday, loadVideos, matchTitle, state, avatarEl, displayName } from "../core.js?v=my8lc7gq";
import { jalaliLabel, clockLabel, fa, matchStatus, durationLabel } from "../format.js?v=my8lc7gq";
import { api } from "../api.js?v=my8lc7gq";
import { go } from "../router.js?v=my8lc7gq";
import { h, icon, openSheet, emptyState } from "../ui.js?v=my8lc7gq";
import { externalLink, mountHighlight, sectionHead, videoCard } from "./shared.js?v=my8lc7gq";

const box = (title, ...items) => h("section", { class: "fan-box" }, h("h3", {}, title), ...items);
const note = (text) => h("p", { class: "fan-note" }, text);
const actions = (...items) => h("div", { class: "fan-actions" }, ...items);
const unique = (values) => [...new Set(values.filter((name) => name && name !== "غیره"))];
const matches = () => dayMatches(state.today);
const allVideos = () => state.videos?.groups.flatMap((group) => group.videos) || [];
const play = (video) => {
  state.pendingVideo = video;
  go("highlights");
};
const videoStrip = (videos, open=play) =>
  h(
    "div",
    { class: "strip" },
    videos.map((v) => videoCard(v, open)),
  );

export function liveView(container) {
  const page = h("section", { class: "page fan-page" }, note("دریافت پخش‌های زنده…"));
  container.append(page);
  function draw() {
    const live = matches().filter((m) => matchStatus(m) === "live");
    const soon = matches().filter((m) => matchStatus(m) === "soon");
    page.replaceChildren(
      ...live.map((m) =>
        h(
          "article",
          { class: "fan-box" },
          m.poster && !fan.spoiler ? h("img", { class: "match-cover", src: m.poster, alt: "" }) : null,
          h("h2", {}, cleanTitle(matchTitle(m))),
          button("● تماشای زنده", () => go("watch", { match: m }), "hot"),
          button("مرکز مسابقه", () => go("match", { match: m })),
        ),
      ),
    );
    const uncertain = matches().filter(m => matchStatus(m) === "unconfirmed");
    if (uncertain.length) page.append(box("در زمان پخش برنامه‌ریزی‌شده",
      note("وضعیت پخش زنده هنوز تأیید نشده است."),
      uncertain.map(m => button("بررسی پخش " + cleanTitle(matchTitle(m)), () => go("watch",{match:m})))));
    if (!live.length && !uncertain.length)
      page.append(
        emptyState({
          icon: "tv",
          title: state.todayFailed ? "پخش‌ها دریافت نشد" : "فعلاً پخش زنده‌ای نداریم",
          action: ["تازه‌سازی", refresh],
        }),
      );
    if (soon.length) page.append(box("پخش‌های بعدی", soon.map(gameRow)));
  }
  const refresh = () => loadToday().catch(() => {});
  if (state.today) draw();
  document.addEventListener("today", draw);
  refresh();
  const timer = setInterval(refresh, 60000);
  return () => {
    clearInterval(timer);
    document.removeEventListener("today", draw);
  };
}

function teamPicker(onChange) {
  const defaults = [
    "استقلال",
    "پرسپولیس",
    "تراکتور",
    "سپاهان",
    "ایران",
    "رئال مادرید",
    "بارسلونا",
    "لیورپول",
    "آرسنال",
    "چلسی",
    "منچستر یونایتد",
    "بایرن مونیخ",
  ];
  const teams = canonical([...directory.teams, ...matches().flatMap((g) => [g.team1, g.team2])]);
  const list = h("div"),
    selected = h("div"),
    hint = note("");
  const input = h("input", {
    type: "search",
    placeholder: "جست‌وجوی تیم یا ورزشکار",
    maxlength: 70,
    "aria-label": "جست‌وجوی تیم یا ورزشکار",
  });
  const render = () => {
    const query = key(input.value);
    const saved = canonical(fan.teams);
    const candidates = query
      ? [...teams.keys()].filter((k) => k.includes(query)).sort((a, b) => a.length - b.length)
      : defaults.map(key);
    const visible = [...new Set(candidates)].filter((k) => teams.has(k) && !saved.has(k)).slice(0, 14);
    function change(name) {
      if (!saved.has(key(name)) && fan.teams.length >= 50) return toast("حداکثر ۵۰ انتخاب مجاز است");
      toggle(fan.teams, saved.get(key(name)) || name);
      saveFan();
      onChange();
      render();
    }
    selected.replaceChildren(
      ...fan.teams.map((t) => button((teams.has(key(t)) ? "" : "تأیید نشده · ") + t + " ×", () => change(t), "hot")),
    );
    list.replaceChildren(...visible.map((k) => button("+ " + teams.get(k), () => change(teams.get(k)))));
    hint.textContent =
      query && !visible.length
        ? saved.has(query)
          ? "قبلاً انتخاب شده"
          : "نامی پیدا نشد. بخشی از نام تیم یا ورزشکار را جست‌وجو کن."
        : "نام را از فهرست مسابقات انتخاب کن. یادآور فقط برای پخش‌های آپارات اسپرت است.";
  };
  selected.className = list.className = "fan-actions";
  input.addEventListener("input", render);
  render();
  return box(
    "تیم‌های من",
    selected,
    actions(input),
    hint,
    list,
    h("h3", {}, "ورزش‌های محبوب"),
    choices(
      fan.sports,
      ["فوتبال", "والیبال", "بسکتبال", "تنیس", "دارت", "اسنوکر"].map((s) => [s, s]),
      saveFan,
    ),
  );
}

export function profileView(container, { section } = {}) {
  const page = h("section", { class: "page fan-page" });
  container.append(page);
  page.classList.add("my-profile");
  let expanded = section;
  let interacted = false;
  page.addEventListener("input", () => { interacted = true });
  const draw = () => {
    const games = fan.recent;
    const reminders = Object.keys(fan.alerts).map((id) => {
      const match = [...matches(), ...fan.recent].find((m) => m.uuid === id);
      return h(
        "div",
        { class: "fan-game" },
        match ? gameRow(match) : note("مسابقه خارج از برنامهٔ امروز"),
        button("لغو", () => {
          delete fan.alerts[id];
          saveFan();
          draw();
        }),
      );
    });
    const daily = h("input", { type: "time", value: fan.daily || "10:00", "aria-label": "ساعت تهران" });
    const alertBox = box(
      "یادآورهای من",
      note("زمان دریافت پیام برای مسابقات تیم‌ها و گزارشگرهای مورد علاقه‌ات را انتخاب کن."),
      reminderControls(),
      ...reminders,
      h("h3", {}, "ارسال برنامهٔ امروز در چت · به وقت تهران"),
      fan.active && fan.connected
        ? actions(
            daily,
            button("ثبت ساعت", () => {
              if (daily.value) {
                fan.daily = daily.value;
                saveFan();
                draw();
              }
            }),
            fan.daily
              ? button("خاموش کردن", () => {
                  fan.daily = "";
                  saveFan();
                  draw();
                })
              : null,
          )
        : null,
      note(fan.daily ? "ارسال روزانه در " + fa(fan.daily) : "ارسال روزانه خاموش است"),
    );
    const picker = teamPicker(() => { teamCount.textContent = fa(fan.teams.length) });
    const priority = ["عادل فردوسی پور", "فرشاد محمدی مرام"];
    const rank = name => { const i=priority.findIndex(p=>key(p)===key(name)); return i<0?priority.length:i; };
    const reporters = [
      ...canonical(
        [
          ...priority,...directory.reporters,
          ...fan.reporters,
          ...matches()
            .filter((m) => m.persianReporter)
            .map((g) => g.reporter),
          ...allVideos().map((v) => v.reporter),
        ].flatMap(voices),
      ).values(),
    ].sort((a, b) => rank(a)-rank(b)||a.localeCompare(b, "fa"));
    const user = state.user;
    const teamCount = h("small", {}, fa(fan.teams.length));
    const search = h("input", {type:"search", placeholder:"جست‌وجوی گزارشگر", "aria-label":"جست‌وجوی گزارشگر"});
    const results = actions();
    function filterReporters() {
      const names = reporters.filter(name => key(name).includes(key(search.value)));
      results.replaceChildren(...names.map(name => button(name, () => reporter(name))));
      if (!names.length) results.append(note("گزارشگری با این نام پیدا نشد."));
    }
    search.addEventListener("input", filterReporters);
    filterReporters();
    const group = (...rows) => h("div", {class:"profile-list"}, ...rows);
    function row(id, glyph, title, content, count) {
      const summary = h("summary", {}, icon(glyph), h("span", {}, title),
        typeof count === "number" ? h("small", {}, fa(count)) : count, icon("chevronLeft"));
      const body = h("div", {class:"profile-body"});
      const panel = h("details", {open:expanded === id}, summary, body);
      const fill = () => body.replaceChildren(typeof content === "function" ? content() : content);
      if (panel.open) fill();
      summary.addEventListener("click", event => {
        event.preventDefault();
        const opening = !panel.open;
        for (const other of page.querySelectorAll("details[open]")) other.open = false;
        expanded = opening ? id : null;
        panel.open = opening;
        if (opening) {
          fill();
          panel.scrollIntoView({block:"start"});
        }
      });
      return panel;
    }
    const hide = h("button", {type:"button", class:"result-toggle", role:"switch",
      "aria-checked":String(fan.spoiler), onclick:()=>{
        fan.spoiler = !fan.spoiler;
        hide.setAttribute("aria-checked",String(fan.spoiler));
        saveFan();
      }}, "مخفی کردن نتایج و تصاویر بازی‌ها", h("span"));
    page.replaceChildren(
      h("div", {class:"profile-owner"}, user ? avatarEl(user) : icon("profile"),
        h("div", {}, h("b", {}, user ? displayName(user) : "هوادار آپارات اسپرت"),
          note(fan.connected ? "متصل به ربات" : "ذخیره روی این دستگاه"))),
      h("h2", {}, "تنظیمات من"),
      group(row("teams","shield","تیم‌ها و ورزش‌های محبوب",picker,teamCount),
        row("reporters","mic","گزارشگرها",h("div",{class:"reporter-picker"},actions(search),results)),
        row("reminders","clock","یادآورها و برنامهٔ روزانه",alertBox),
        hide),
      h("h2", {}, "کتابخانهٔ من"),
      group(row("saved","trophy","بازی‌های ذخیره‌شده",()=>fan.saved.length ? h("div",{class:"fan-page"},fan.saved.map(gameRow)) : note("از صفحهٔ مسابقه بازی دلخواهت را ذخیره کن."),fan.saved.length),
        ...[["videos","play","بعداً می‌بینم"],["likes","clapper","ویدیوهای پسندیده"],["history","clock","تاریخچهٔ تماشا"]].map(
          ([id,glyph,title])=>row(id,glyph,title,()=>fan[id].length ? videoStrip(fan[id]) : note("هنوز ویدیویی اینجا نیست."),fan[id].length)),
        row("recent","calendar","بازی‌های اخیر",()=>games.length ? h("div",{class:"fan-page"},games.slice(0,10).map(gameRow)) : note("هنوز مسابقه‌ای باز نکرده‌ای."))),
    );
    if (section) requestAnimationFrame(() => page.querySelector("details[open]")?.scrollIntoView({block:"start"}));
    section = null;
  };
  draw();
  Promise.allSettled([
    loadToday(),
    loadVideos(),
    api("/api/directory", { timeoutMs: 3500 }).then((data) => {
      if (data?.teams?.length) directory = data;
    }),
  ]).then(() => {
    if (
      page.isConnected &&
      !page.contains(document.activeElement) &&
      !page.querySelector("input[type=search]")?.value
    ) {
      if (!interacted) draw();
    }
  });
}

export async function reporter(name) {
  const content = h("div", { class: "fan-page" });
  const dismiss = openSheet({ title: name, content });
  const follow = button("", () => {
    toggle(fan.reporters, name);
    saveFan();
    label();
  });
  const label = () => {
    follow.textContent = fan.reporters.includes(name) ? "✓ دنبال می‌کنم" : "دنبال کردن";
  };
  label();
  content.append(follow);
  const details = await api("/api/reporter/" + encodeURIComponent(name)).catch(() => null);
  const games = details?.matches?.length ? details.matches : matches().filter((m) => hasVoice(m, name));
  if (details?.bio?.image) content.prepend(h("img", { class: "avatar", src: details.bio.image, alt: name }));
  if (details?.bio?.description) content.append(note(details.bio.description));
  const rating = note(
    details?.rating?.total
      ? "★ " + fa(details.rating.stars.toFixed(1)) + " از " + fa(details.rating.total) + " رأی"
      : "هنوز امتیازی ثبت نشده",
  );
  content.append(rating);
  if (games.some((g) => matchStatus(g) === "past"))
    content.append(
      actions(
        [1, 2, 3, 4, 5].map((n) =>
          button("★ " + fa(n), async () => {
            try {
              await fanApi("rating", name, n);
              rating.textContent = "امتیاز شما " + fa(n) + " از ۵";
            } catch {
              toast("برای امتیازدهی از داخل بازو وارد شو");
            }
          }),
        ),
      ),
    );
  for (const [title, past] of [
    ["برنامه‌های آینده", false],
    ["آرشیو گزارش‌ها", true],
  ]) {
    const selected = games.filter((g) => (matchStatus(g) === "past") === past);
    if (selected.length)
      content.append(
        box(
          title,
          selected.map((g) =>
            button(cleanTitle(g.title), () => {
              dismiss();
              setTimeout(() => go("match", { match: g }), 250);
            }),
          ),
        ),
      );
  }
  const clips = allVideos().filter((v) => hasVoice(v, name));
  if (clips.length) content.append(videoStrip(clips,(clip)=>{
    if(!history.state?.sheet){dismiss();play(clip);return;}
    window.addEventListener("popstate",()=>play(clip),{once:true});
    dismiss();
  }));
  if(!clips.length && !games.length)content.append(note("هنوز مسابقه یا ویدیویی از این گزارشگر در فهرست فعلی نیست."));
}

const eventLabels = {
  goal: "گل",
  yellow_card: "کارت زرد",
  red_card: "کارت قرمز",
  substitution: "تعویض",
  own_goal: "گل به خودی",
  penalty_scored: "گل پنالتی",
  penalty_missed: "پنالتی از دست رفت",
};
export function matchView(container, { match }) {
  remember("recent", match);
  if (fan.connected) fanApi("event", "match_open", match.title).catch(() => {});
  const panel = h("section", { class: "page fan-page" });
  const info = h("div", { class: "fan-box" }, note("دریافت اطلاعات مسابقه…"));
  const date = jalaliLabel(match.startsAt.slice(0, 10));
  const head = h(
    "div",
    { class: "center-hero" },
    note(match.league),
    h("h2", {}, cleanTitle(matchTitle(match))),
    h("b", {}, date.weekday + " " + fa(date.day) + " " + date.month + " · " + clockLabel(match)),
  );
  const controls = actions(
    saveButton(match),
    bell(match),
    button("اشتراک", () => share(cleanTitle(match.title), state.config.links.site + "/m/" + match.uuid)),
  );
  const watch = button("● تماشای زنده", () => go("watch", { match }), "hot");
  watch.hidden = !["live","unconfirmed"].includes(matchStatus(match));
  if (matchStatus(match) === "unconfirmed") watch.textContent = "بررسی پخش در آپارات اسپرت";
  const related = matches().filter(
    (m) => m.uuid !== match.uuid && (m.league === match.league || (m.sport && m.sport === match.sport)),
  );
  const extra = h("div", { class: "fan-page" });
  const clips = allVideos().filter(
    (v) =>
      match.team1 &&
      match.team2 &&
      match.team1 !== "غیره" &&
      match.team2 !== "غیره" &&
      v.title.includes(match.team1) &&
      v.title.includes(match.team2),
  );

  panel.append(head, watch, controls, info, extra);
  if (match.reporter && match.persianReporter)
    panel.append(...voices(match.reporter).map((name) => button("🎙 " + name, () => reporter(name))));
  const ballot = canVote(match) && poll(match);
  if (ballot) panel.append(ballot);
  if (clips.length) panel.append(box("ویدیوهای این دو تیم", videoStrip(clips.slice(0, 5))));
  if (related.length) panel.append(box("بازی‌های مرتبط", related.map(gameRow)));
  panel.append(
    externalLink(
      state.config.links.site + "/m/" + match.uuid,
      "btn btn--ghost",
      "صفحه و گفتگوی مسابقه در آپارات اسپرت",
    ),
  );
  const cheers = box("روی سکوها", note("واکنش هواداران در دو دقیقهٔ اخیر"));
  const board = note("");
  const phrases = ["👏 عالی بود", "🔥 چه بازی‌ای", "😱 باورم نمی‌شه", "🧤 چه مهاری", "⚡ حمله کن", "💚 تا آخرش"];
  async function react(value) {
    cheers.hidden = !fan.connected || matchStatus(match) !== "live" || watch.hidden || !revealed;
    if (cheers.hidden || document.hidden) return;
    try {
      const result = await fanApi("cheer", match.uuid, value);
      board.textContent =
        result.rows.map((row) => phrases[row.phrase] + " × " + fa(row.n)).join("   •   ") || "اولین واکنش رو ثبت کن";
    } catch {
      if (value !== undefined) toast("کمی صبر کن و دوباره امتحان کن");
    }
  }
  cheers.hidden = true;
  cheers.append(board, actions(phrases.map((p, i) => button(p, () => react(i)))));
  extra.after(cheers);
  container.append(panel);
  let tab = "آمار";
  let revealed = !fan.spoiler;
  const refresh = async () => {
    const data = await api("/api/match/" + encodeURIComponent(match.uuid), { timeoutMs: 15000 }).catch(() => null);
    if (!panel.isConnected) return;
    const ended =
      /finished|^end/.test(data?.status) ||
      (!data?.minute && data?.status !== "live" && matchStatus({ ...match, status: "" }) === "past");
    if (ballot && (!canVote(match) || ended || data?.status === "live")) ballot.remove();
    if (ended) watch.hidden = true;
    else if (data?.status === "live" || matchStatus(match) === "live") watch.hidden = false;
    extra.replaceChildren();
    if (data?.video) {
      const uid = data.video;
      const link = state.config.links.site + "/v/" + uid;
      extra.append(
        button("تماشای خلاصه بازی", () =>
          play({ uid, title: "خلاصه بازی " + match.title, frame: link + "/iframe", watchUrl: link }),
        ),
      );
    }
    const draw = () => {
      if (!revealed)
        return info.replaceChildren(
          button("🙈 نمایش نتیجه و اتفاقات", () => {
            revealed = true;
            draw();
            react();
          }),
        );
      if (!data)
        return info.replaceChildren(
          note(
            matchStatus(match) === "soon"
              ? "مسابقه هنوز شروع نشده. ترکیب و آمار در صورت انتشار اینجا نمایش داده می‌شوند."
              : "آمار این مسابقه فعلاً در دسترس نیست.",
          ),
          actions(
            button("بررسی دوباره", refresh),
            externalLink(state.config.links.site + "/m/" + match.uuid, "fan-action", "صفحه مسابقه"),
          ),
        );
      const rows = h("div", { class: "fan-page" });
      const side = (s) => (s === "home" ? match.team1 : match.team2);
      if (tab === "آمار")
        for (const [name, a, b, unit] of data.stats || []) {
          const val = (n) => fa(n) + (unit === "percent" ? "٪" : "");
          rows.append(h("div", { class: "statline" }, h("b", {}, val(a)), name, h("b", {}, val(b))));
        }
      if (tab === "ترکیب")
        for (const t of data.lineups || [])
          rows.append(
            box(
              side(t.side),
              note([t.formation, t.coach].filter(Boolean).join(" · ")),
              t.names.map(([n, name]) => h("p", {}, fa(n || ""), "  ", name)),
            ),
          );
      if (tab === "اتفاقات")
        for (const e of data.events || [])
          rows.append(
            h(
              "div",
              { class: "timeline-event" },
              h("b", {}, fa(e.minute) + (e.extra ? "+" + fa(e.extra) : "") + "′ "),
              eventLabels[e.type] || e.type,
              " · ",
              e.player,
              e.other ? " / " + e.other : "",
              note(side(e.side)),
            ),
          );
      if (!rows.childElementCount) rows.append(note("هنوز اطلاعات این بخش منتشر نشده"));
      info.replaceChildren(
        data.score
          ? h("strong", { class: "score", dir: "ltr" }, fa(data.score.join(" – ")))
          : note("نتیجه در دسترس نیست"),
        note(
          [data.source, ended ? "پایان بازی" : data.minute ? "دقیقه " + fa(data.minute) : ""]
            .filter(Boolean)
            .join(" · "),
        ),
        actions(
          ["آمار", "ترکیب", "اتفاقات"].map((name) =>
            button(
              name,
              () => {
                tab = name;
                draw();
              },
              tab === name ? "hot" : "",
            ),
          ),
        ),
        rows,
        actions(
          (data.links || []).map((url) =>
            externalLink(url, "fan-action", url.includes("footba11") ? "فوتبال ۱۱" : "فوتبالی"),
          ),
          externalLink("https://www.varzesh3.com/livescore", "fan-action", "نتایج ورزش ۳"),
        ),
      );
    };
    draw();
  };
  refresh();
  const timer = setInterval(() => {
    if (!document.hidden) refresh();
  }, 45000);
  const chatTimer = setInterval(() => react(), 15000);
  react();
  return () => {
    clearInterval(timer);
    clearInterval(chatTimer);
  };
}

export function reels(container, { videos, index = 0 }) {
  const deck = h("section", { class: "reel-deck" });
  const cards = videos.map((video) => {
    const frame = h("div", { class: "reel-frame" });
    const card = h(
      "article",
      { class: "reel" },
      frame,
      h("h2", {}, cleanTitle(video.title)),
      note(durationLabel(video.duration)),
      actions(
        saveButton(video),
        saveButton(video, "likes"),
        button("اشتراک", () => share(cleanTitle(video.title), video.watchUrl)),
      ),
      
    );
    deck.append(card);
    return card;
  });
  container.append(deck);
  const players=new Map();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const frame = entry.target.firstElementChild;
        players.get(frame)?.();
        players.delete(frame);
        frame.replaceChildren();
        if (entry.intersectionRatio < 0.65) continue;
        const video = videos[cards.indexOf(entry.target)];
        const poster = h(
          "div",
          { class: "reel-cover" },
          !fan.spoiler && video.poster ? h("img", { src: video.poster, alt: "" }) : null,
          externalLink(video.watchUrl, "fan-action hot", "تماشا در آپارات اسپرت"),
        );
        frame.append(poster);
        const watch=poster.querySelector("a");
        watch.hidden=true;
        const loading=note("در حال آماده‌سازی پخش…");
        poster.append(loading);
        players.set(frame,mountHighlight(frame,video,()=>{
          poster.remove();
          remember("history",video);
        },()=>{
          loading.remove();
          watch.hidden=false;
          frame.replaceChildren(poster);
        }));
      }
    },
    { root: deck, threshold: 0.65 },
  );
  deck.scrollTop = index * deck.clientHeight;
  cards.forEach((card) => observer.observe(card));
  return () => {observer.disconnect();for(const stop of players.values())stop();players.clear()};
}
