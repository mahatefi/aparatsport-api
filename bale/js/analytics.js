import { fanApi, fan } from "./fan.js?v=my79tvuq";
import { appPlatform, isPreview, startParam } from "./tg.js?v=my79tvuq";

export function initAnalytics() {
  if (isPreview()) return;
  const platform = appPlatform();
  if (fan.connected && window.IntersectionObserver) {
    const seen = new Set(),
      pending = new Set();
    let timer;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          observer.unobserve(entry.target);
          const kind = entry.target.dataset.track;
          if (!kind || seen.has(kind)) continue;
          seen.add(kind);
          pending.add(kind);
          clearTimeout(timer);
          timer = setTimeout(() => {
            fanApi("impressions", "", [...pending]).catch(() => {});
            pending.clear();
          }, 350);
        }
    });
    const observe = (node) => {
      if (node.dataset.track && !seen.has(node.dataset.track)) observer.observe(node);
    };
    new MutationObserver((changes) => {
      for (const change of changes)
        for (const node of change.addedNodes)
          if (node.nodeType === 1) {
            observe(node);
            node.querySelectorAll("[data-track]").forEach(observe);
          }
    }).observe(document.body, { subtree: true, childList: true });
  }
  const track = (kind, item = "") => {
    if (fan.connected) fanApi("event", kind, item).catch(() => {});
    fetch("https://server-724c718f-b042-42f3-8119-fcb1932df4b0.eu-west1-a.arvancompute.ir:5600/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platform, kind }),
      credentials: "omit", keepalive: true,
    }).catch(() => {});
  };
  track("app_open", new URLSearchParams(location.search).get("campaign") || startParam() || "");
  document.addEventListener(
    "click",
    (event) => {
      const kind = event.target.closest?.("[data-track]")?.dataset.track;
      if (kind) track(kind, event.target.closest("[data-track]").dataset.id || "");
    },
    { capture: true },
  );
}
