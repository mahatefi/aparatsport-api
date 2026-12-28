import { cleanTitle, fan } from "../fan.js?v=my79tvuq";
import { durationLabel } from "../format.js?v=my79tvuq";
import { openLink } from "../tg.js?v=my79tvuq";
import { h, icon } from "../ui.js?v=my79tvuq";

export function externalLink(url, className, ...children) {
  return h("a", { class: className, href: url, target: "_blank", rel: "noopener",
    onclick: (event) => { event.preventDefault(); openLink(event.currentTarget.href); } }, ...children);
}

export const gameClubLogo = () => h("img", { class: "prize-panel__logo", src: "./assets/brand/game-club-logo.webp", alt: "", width: 480, height: 323 });

export const playerFrame = (title) => h("iframe", {
  title,
  allow: "autoplay; fullscreen; picture-in-picture; encrypted-media",
  allowfullscreen: true,
});

/** The heading of a section, with an optional chip after the title and a link to the rest. */
export function sectionHead(title, { chip, moreLabel, onMore, track } = {}) {
  return h("div", { class: "section-head" },
    h("h2", { class: "section-head__title" }, title, chip),
    moreLabel ? h("button", { class: "section-head__more", type: "button", dataset: track ? { track } : undefined, onclick: onMore }, moreLabel, icon("chevronLeft")) : null);
}

/** One video: poster, length, title and when it was posted. The whole card starts it. */
export function videoCard(video, play) {
  const title = cleanTitle(video.title);
  const img = h("img", { src: video.posterSmall || video.poster, alt: "", loading: "lazy", decoding: "async" });
  img.addEventListener("error", () => img.remove(), { once: true });
  return h("button", { class: "video-card", type: "button", dataset: { track: "video_card" }, "aria-label": `پخش ${title}`, onclick: () => play(video) },
    h("span", { class: "video-card__thumb" },
      fan.spoiler ? null : img,
      h("span", { class: "video-card__play" }, icon("play", { filled: true })),
      video.duration ? h("span", { class: "video-card__duration" }, durationLabel(video.duration)) : null),
    h("span", { class: "video-card__title" }, title),
    h("span", { class: "video-card__meta" },
      video.reporter ? h("span", { class: "reporter-tag" }, icon("mic"), video.reporter) : null,
      video.postedLabel ? h("span", {}, video.postedLabel) : null));
}

// Only a metadata event from this iframe indicates a playable stream.
export function mountHighlight(container, video, ready, unavailable) {
  const iframe = playerFrame(cleanTitle(video.title));
  const src = new URL("player.html", location.href);
  const release = new URL(import.meta.url).searchParams.get("v");
  if (release) src.searchParams.set("v", release);
  src.searchParams.set("uid",video.uid);
  const destroy = () => {
    clearTimeout(timer);
    window.removeEventListener("message",receive);
    iframe.remove();
  };
  function fail() {
    destroy();
    unavailable();
  }
  function receive(event){
    if(event.origin!==location.origin || event.source!==iframe.contentWindow || event.data?.type!=="sport-player")return;
    if(event.data.status==="ready"){
      clearTimeout(timer);
      ready(iframe);
    }else if(event.data.status==="unavailable")fail();
  }
  const timer=setTimeout(fail,18000);
  window.addEventListener("message",receive);
  iframe.src=src.href;
  container.prepend(iframe);
  return destroy;
}
