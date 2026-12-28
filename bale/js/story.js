import { api } from "./api.js?v=my78g94e";
import { fa, jalaliLabel, clockLabel } from "./format.js?v=my78g94e";
import crests from "./crests.js?v=my78g94e";

function image(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    const timer = setTimeout(() => resolve(null), 5000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}
async function crest(game, side) {
  const url = game.logos?.[side];
  if (crests[url]) return image(crests[url]);
  const data = await api("/api/crest/" + encodeURIComponent(game.uuid) + "/" + side, { timeoutMs: 6500 }).catch(
    () => null,
  );
  return image(data?.src);
}
export async function drawStory(canvas, g, choice) {
  const [brand, home, away] = await Promise.all([
    image("./assets/brand/logo-light.png"),
    crest(g, "home"),
    crest(g, "away"),
    document.fonts.ready,
  ]);
  const ctx = canvas.getContext("2d");
  const lime = "#c4ff63",
    white = "#f6fff4",
    muted = "#b3d2c8";
  const fill = (color, x, y, w, h, r = 0) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const line = (text, x, y, size, color = white, width = 930, weight = 800) => {
    ctx.font = weight + " " + size + "px Vazirmatn, sans-serif";
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.fillText(text, x, y, width);
  };
  const fit = (img, x, y, w, h) => {
    const ratio = Math.min(w / img.naturalWidth, h / img.naturalHeight);
    const a = img.naturalWidth * ratio,
      b = img.naturalHeight * ratio;
    ctx.drawImage(img, x - a / 2, y - b / 2, a, b);
  };
  const glow = ctx.createRadialGradient(510, 640, 20, 510, 640, 1080);
  glow.addColorStop(0, "#487d36");
  glow.addColorStop(0.52, "#123d31");
  glow.addColorStop(1, "#041712");
  fill(glow, 0, 0, 1080, 1920);
  ctx.save();
  ctx.translate(540, 656);
  ctx.rotate(-0.29);
  for (let i = -16; i <= 16; i++) fill(i % 2 ? "#00000012" : "#ffffff04", i * 86, -1500, 86, 3200);
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, 326 + i * 31, 0, Math.PI * 2);
    ctx.strokeStyle = "#d1ff9c26";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
  for (let j = 0; j < 2; j++) {
    ctx.save();
    ctx.translate(j ? 1060 : 20, 370);
    ctx.rotate(j ? -0.4 : 0.4);
    ctx.shadowColor = "#b6ffab";
    ctx.shadowBlur = 22;
    for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) fill("#eeffcb", i * 27 - 108, k * 23, 17, 14, 4);
    ctx.restore();
  }
  for (let i = 0; i < 72; i++) {
    const x = (i * 127) % 1080,
      y = 350 + ((i * 243) % 719);
    if (Math.abs(x - 540) < 322) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(i);
    fill(i % 2 ? "#d6ff6899" : "#f2fffc63", 0, 0, 5 + (i % 5), 16);
    ctx.restore();
  }
  if (brand) fit(brand, 540, 217, 390, 90);
  else line("آپارات اسپرت", 540, 215, 59);
  const seal = (img, name, x, y, r) => {
    ctx.save();
    ctx.shadowColor = "#03170a88";
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 16;
    fill("#f8fdf6", x - r, y - r, 2 * r, 2 * r, r);
    ctx.restore();
    if (img) fit(img, x, y, r * 1.48, r * 1.48);
    else line(name.slice(0, 2), x, y, r * 0.74, "#173e30", r * 1.6);
  };
  const team = choice === 1 ? g.team1 : g.team2;
  fill(lime, 268, 384, 544, 544, 272);
  fill("#103e2d", 276, 392, 528, 528, 264);
  seal(choice === 1 ? home : away, team, 540, 656, 241);
  fill(lime, 401, 894, 278, 75, 38);
  line("تیم من", 540, 935, 42, "#122817");
  line(team, 540, 1077, 112);
  line("من طرفدار این تیمم، تو چطور؟", 540, 1190, 43, muted, 900, 500);
  fill("#aaf6da25", 60, 1280, 960, 393, 52);
  fill("#09231f", 63, 1283, 954, 387, 50);
  line(g.league || "روز مسابقه", 540, 1353, 38, muted, 820, 600);
  seal(home, g.team1, 816, 1470, 73);
  seal(away, g.team2, 264, 1470, 73);
  line(clockLabel(g), 540, 1458, 60, lime, 270);
  const date = jalaliLabel(g.startsAt.slice(0, 10));
  line(date.weekday + " " + fa(date.day) + " " + date.month, 540, 1525, 31, muted, 264, 500);
  line(g.team1, 816, 1602, 38, white, 344);
  line(g.team2, 264, 1602, 38, white, 344);
  ctx.direction = "ltr";
  ctx.font = "bold 38px Vazirmatn, sans-serif";
  ctx.fillStyle = lime;
  ctx.fillText("@aparatsport", 540, 1740);
}
