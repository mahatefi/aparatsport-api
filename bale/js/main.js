import { initFan } from "./fan.js?v=my7767fa";
import { api } from "./api.js?v=my7767fa";
import { h, icon } from "./ui.js?v=my7767fa";
import { appPlatform } from "./tg.js?v=my7767fa";
import { initAnalytics } from "./analytics.js?v=my7767fa";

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
    const { installMock } = await import("./mock.js?v=my7767fa");
    installMock();
  }

  const { start } = await import("./shell.js?v=my7767fa");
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
