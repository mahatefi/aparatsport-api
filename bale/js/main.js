import { initFan } from "./fan.js?v=my8lc7gq";
import { api } from "./api.js?v=my8lc7gq";
import { h, icon } from "./ui.js?v=my8lc7gq";
import { appPlatform } from "./tg.js?v=my8lc7gq";
import { initAnalytics } from "./analytics.js?v=my8lc7gq";

const boot = document.getElementById("boot");

async function main() {
  let config;
  try {
    config = await api("/api/config");
  } catch {
    return showBootError();
  }

  // The browser preview is only offered when the server was started with DEV_MODE=1.
  if (config.devMode && appPlatform() === "web") {
    const { installMock } = await import("./mock.js?v=my8lc7gq");
    installMock();
  }

  const { start } = await import("./shell.js?v=my8lc7gq");
  await initFan();
  initAnalytics();
  start(config);
}

function showBootError() {
  boot.replaceChildren(
    h("img", { class: "boot__logo", src: "./assets/brand/logo-light.png", alt: "آپارات اسپرت" }),
    h("p", { class: "boot__error" }, "ارتباط با سرور برقرار نشد"),
    h("button", { class: "btn btn--primary", type: "button", onclick: () => location.reload() }, icon("refresh"), "تلاش دوباره"),
  );
}

main();
