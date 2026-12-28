import { appPlatform, isPreview } from "./tg.js";

export function initAnalytics() {
  if (isPreview()) return;
  const platform = appPlatform();
  const track = (kind) => {
    fetch("https://server-724c718f-b042-42f3-8119-fcb1932df4b0.eu-west1-a.arvancompute.ir:5600/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platform, kind }),
      credentials: "omit", keepalive: true,
    }).catch(() => {});
  };
  track("app_open");
  document.addEventListener("click", (event) => {
    const kind = event.target.closest?.("[data-track]")?.dataset.track;
    if (kind) track(kind);
  }, { capture: true });
}
