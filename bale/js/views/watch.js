import { remember, cleanTitle } from "../fan.js?v=my78g94e";
import { go } from "../router.js?v=my78g94e";
import { checkGeo, matchTitle, matchUrl } from "../core.js?v=my78g94e";
import { reporterName } from "../format.js?v=my78g94e";
import { h, icon } from "../ui.js?v=my78g94e";
import { externalLink, playerFrame } from "./shared.js?v=my78g94e";

const APP_URL = "https://www.aparatsport.ir/app";

export function watchView(container, { match }) {
  remember("recent",match);
  const title = cleanTitle(matchTitle(match));
  const directUrl = matchUrl(match);
  const frame = h("div", { class: "player__frame watch__frame" });
  const notice = h("div", { class: "watch__notice", role: "status", hidden: true });
  const retry = h("button", { class: "btn btn--ghost", type: "button", onclick: startPlayback }, icon("refresh"), "دوباره امتحان کن");
  const direct = externalLink(directUrl, "btn btn--ghost watch__site", icon("external"), "صفحه بازی در آپارات اسپرت");
  direct.dataset.track = "live_site";
  const install = externalLink(APP_URL, "btn btn--primary", "نصب اپ", icon("chevronLeft"));
  install.dataset.track = "install_app";
  let active = true;
  let timer;

  async function startPlayback() {
    notice.hidden = true;
    frame.classList.remove("is-ready");
    const status = h("div", { class: "player__status", role: "status" },
      h("span", { class: "spinner" }), h("p", {}, "در حال آماده‌سازی پخش زنده…"));
    frame.replaceChildren(status);
    const isIran = await checkGeo();
    if (!active) return;
    if (isIran === false) {
      status.replaceChildren(icon("shield"), h("p", {}, "پخش زنده به اتصال داخل ایران نیاز داره."), retry);
      notice.replaceChildren("با فیلترشکن روشن نمی‌تونی بازی رو زنده ببینی. اگر روشنه، خاموشش کن و دوباره امتحان کن.");
      notice.hidden = false;
      return;
    }

    const iframe = playerFrame(`پخش زنده ${title}`);
    iframe.onload = () => {
      clearTimeout(timer);
      frame.classList.add("is-ready");
      status.remove();
    };
    iframe.src = `https://www.aparatsport.ir/m/${encodeURIComponent(match.uuid)}/iframe`;
    frame.prepend(iframe);
    timer = setTimeout(() => {
      iframe.remove();
      status.replaceChildren(h("p", {}, "پخش زنده بارگیری نشد."), retry);
    }, 12_000);
  }

  container.append(h("section", { class: "page watch" },
    h("header", { class: "watch__heading" },
      h("div", { class: "watch__meta" }, h("span", { class: "live-pill" }, "زنده"), match.league === title ? null : match.league),
      h("h2", {}, title),
      match.persianReporter && match.reporter
        ? h("span", { class: "reporter-tag" }, icon("mic"), `گزارش ${reporterName(match.reporter)}`) : null),
    frame,
    notice,
    h("button",{class:"fan-action",onclick:()=>go("match",{match})},"آمار و ترکیب دو تیم"),
    direct,
    h("aside", { class: "watch__app" },
      h("span", { class: "watch__app-mark" }, h("img", { src: "./assets/brand/ball.svg", alt: "", width: 25, height: 25 })),
      h("div", {}, h("b", {}, "اپلیکیشن آپارات اسپرت"), h("p", {}, "مسابقه‌ها رو توی اپ دنبال کن.")),
      install),
  ));
  startPlayback();
  return () => {
    active = false;
    clearTimeout(timer);
    frame.replaceChildren();
  };
}
