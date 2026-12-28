import { cleanTitle, fan } from "../fan.js?v=my7767fa";
import { durationLabel } from "../format.js?v=my7767fa";
import { openLink } from "../tg.js?v=my7767fa";
import { h, icon } from "../ui.js?v=my7767fa";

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
